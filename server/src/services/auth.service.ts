import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { AppContext } from '../context';
import { withTransaction, isPgError } from '../db/pool';
import { AppError } from '../errors';
import {
  hashPassword,
  hashResetCode,
  newResetCode,
  newSessionToken,
  safeEqualHex,
  verifyAgainstDummy,
  verifyPassword,
} from '../lib/crypto';
import { logDevResetCode } from '../logger';
import { userDto, type Row } from '../mappers';

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const RESET_TTL_MS = 15 * 60 * 1000;
export const RESET_MAX_ATTEMPTS = 5; // wrong guesses per code
export const RESET_WINDOW_MS = 60 * 60 * 1000;
export const RESET_MAX_CODES_PER_HOUR = 5; // per account
export const RESET_MAX_GUESSES_PER_HOUR = 10; // per account, summed over all codes
/** Reset rows must outlive the window above, or purging them would refill the budgets. */
export const RESET_RETENTION_MS = 24 * 60 * 60 * 1000;

const INVALID_CREDENTIALS = () => new AppError('INVALID_CREDENTIALS', 'Incorrect email or password');
const INVALID_CODE = () =>
  new AppError('VALIDATION_ERROR', 'Invalid or expired code', { code: 'Invalid or expired code' });

async function createSession(db: Pool | PoolClient, ctx: AppContext, userId: string): Promise<string> {
  const { token, tokenHash } = newSessionToken();
  await db.query('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)', [
    userId,
    tokenHash,
    new Date(ctx.now().getTime() + SESSION_TTL_MS),
  ]);
  return token;
}

export async function register(ctx: AppContext, input: { name: string; email: string; password: string }) {
  const passwordHash = await hashPassword(input.password);
  try {
    return await withTransaction(ctx.pool, async (db) => {
      const { rows } = await db.query<Row>(
        'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING *',
        [input.name.trim(), input.email, passwordHash],
      );
      const user = rows[0]!;
      await db.query('INSERT INTO user_settings (user_id) VALUES ($1)', [user.id]);
      const token = await createSession(db, ctx, user.id);
      return { token, user: userDto(user) };
    });
  } catch (err) {
    if (isPgError(err, '23505', 'users_email_lower_key')) {
      throw new AppError('EMAIL_TAKEN', 'An account with this email already exists', {
        email: 'Already in use',
      });
    }
    throw err;
  }
}

export async function login(ctx: AppContext, input: { email: string; password: string }) {
  const { rows } = await ctx.pool.query<Row>('SELECT * FROM users WHERE lower(email) = lower($1)', [input.email]);
  const user = rows[0];
  // Same work and same error for unknown email and wrong password.
  const ok = user ? await verifyPassword(input.password, user.password_hash) : await verifyAgainstDummy(input.password);
  if (!user || !ok) throw INVALID_CREDENTIALS();
  const token = await createSession(ctx.pool, ctx, user.id);
  return { token, user: userDto(user) };
}

export async function logout(ctx: AppContext, tokenHash: string): Promise<void> {
  await ctx.pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
}

/**
 * Always succeeds from the caller's point of view; never reveals whether the email exists or whether the
 * account is throttled (no code is made then, the answer is the same). At most RESET_MAX_CODES_PER_HOUR
 * codes per account per hour.
 */
export async function forgotPassword(ctx: AppContext, email: string): Promise<void> {
  const { rows } = await ctx.pool.query<{ id: string; email: string }>(
    'SELECT id, email FROM users WHERE lower(email) = lower($1)',
    [email],
  );
  const user = rows[0];
  if (!user) return;
  const code = newResetCode();
  const resetId = randomUUID();
  const now = ctx.now();
  const created = await withTransaction(ctx.pool, async (db): Promise<boolean> => {
    // Serialises concurrent requests for the same account so the count below cannot be raced.
    const locked = await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [user.id]);
    if (locked.rowCount === 0) return false;
    const recent = await db.query<{ n: string }>(
      'SELECT count(*) AS n FROM password_resets WHERE user_id = $1 AND created_at > $2',
      [user.id, new Date(now.getTime() - RESET_WINDOW_MS)],
    );
    if (Number(recent.rows[0]!.n) >= RESET_MAX_CODES_PER_HOUR) return false;
    await db.query('UPDATE password_resets SET used_at = $2 WHERE user_id = $1 AND used_at IS NULL', [user.id, now]);
    await db.query(
      'INSERT INTO password_resets (id, user_id, code_hash, expires_at, created_at) VALUES ($1, $2, $3, $4, $5)',
      [resetId, user.id, hashResetCode(ctx.config.appSecret, resetId, code), new Date(now.getTime() + RESET_TTL_MS), now],
    );
    return true;
  });
  if (created) logDevResetCode(ctx.config.nodeEnv, user.email, code);
}

export async function resetPassword(
  ctx: AppContext,
  input: { email: string; code: string; password: string },
): Promise<void> {
  const passwordHash = await hashPassword(input.password); // before any lock: scrypt is slow
  const now = ctx.now();
  const outcome = await withTransaction(ctx.pool, async (db): Promise<'ok' | 'bad'> => {
    // The user row is the per-account mutex: concurrent resets run one after the other, each seeing the
    // previous one's result (a used code, spent attempts).
    const owner = await db.query<{ id: string }>('SELECT id FROM users WHERE lower(email) = lower($1) FOR UPDATE', [
      input.email,
    ]);
    const userId = owner.rows[0]?.id;
    if (!userId) return 'bad';

    // Per-account budget over ALL codes of the last hour, so asking for a fresh code does not refill it.
    const guesses = await db.query<{ n: string }>(
      'SELECT coalesce(sum(attempts), 0) AS n FROM password_resets WHERE user_id = $1 AND created_at > $2',
      [userId, new Date(now.getTime() - RESET_WINDOW_MS)],
    );
    if (Number(guesses.rows[0]!.n) >= RESET_MAX_GUESSES_PER_HOUR) return 'bad';

    const { rows } = await db.query<Row>(
      `SELECT id, code_hash, attempts FROM password_resets
        WHERE user_id = $1 AND used_at IS NULL AND expires_at > $2
        ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [userId, now],
    );
    const reset = rows[0];
    if (!reset || reset.attempts >= RESET_MAX_ATTEMPTS) return 'bad';
    // Count every attempt (committed even when the code is wrong).
    await db.query('UPDATE password_resets SET attempts = attempts + 1 WHERE id = $1', [reset.id]);
    if (!safeEqualHex(reset.code_hash, hashResetCode(ctx.config.appSecret, reset.id, input.code))) return 'bad';
    await db.query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [userId, passwordHash]);
    await db.query('UPDATE password_resets SET used_at = $2 WHERE id = $1', [reset.id, now]);
    await db.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
    return 'ok';
  });
  if (outcome === 'bad') throw INVALID_CODE();
}
