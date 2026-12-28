import type { AppContext } from '../context';
import { isPgError, one } from '../db/pool';
import { AppError, notFound } from '../errors';
import { verifyPassword } from '../lib/crypto';
import { cardDto, settingsDto, userDto, type Row } from '../mappers';
import { withTransaction } from '../db/pool';

export async function getUser(ctx: AppContext, id: string) {
  const row = await one<Row>(ctx.pool, 'SELECT * FROM users WHERE id = $1', [id]);
  if (!row) throw new AppError('UNAUTHORIZED', 'Account no longer exists');
  return userDto(row);
}

export interface ProfilePatch {
  name?: string;
  email?: string;
  phone?: string | null;
  licenceValidUntil?: number | null;
  /** Required when `email` changes to a different address. */
  currentPassword?: string;
}

// Whitelist: request keys never reach SQL as identifiers.
const PROFILE_COLUMNS: Record<Exclude<keyof ProfilePatch, 'currentPassword'>, string> = {
  name: 'name',
  email: 'email',
  phone: 'phone',
  licenceValidUntil: 'licence_valid_until',
};

export async function updateUser(ctx: AppContext, id: string, patch: ProfilePatch, currentTokenHash: string) {
  const { currentPassword, ...fields } = patch;
  const sets: string[] = [];
  const params: unknown[] = [id];
  for (const key of Object.keys(PROFILE_COLUMNS) as (keyof typeof PROFILE_COLUMNS)[]) {
    if (fields[key] === undefined) continue;
    params.push(fields[key]);
    sets.push(`${PROFILE_COLUMNS[key]} = $${params.length}`);
  }
  if (sets.length === 0) return getUser(ctx, id);

  // Changing the sign-in email needs the current password (a stolen session alone must not take over the account).
  let emailChanged = false;
  if (fields.email !== undefined) {
    const current = await one<Row>(ctx.pool, 'SELECT email, password_hash FROM users WHERE id = $1', [id]);
    if (!current) throw new AppError('UNAUTHORIZED', 'Account no longer exists');
    emailChanged = current.email.toLowerCase() !== fields.email.toLowerCase();
    if (emailChanged) {
      if (!currentPassword) {
        throw new AppError('VALIDATION_ERROR', 'Invalid request', { currentPassword: 'Required to change your email' });
      }
      if (!(await verifyPassword(currentPassword, current.password_hash))) {
        throw new AppError('INVALID_CREDENTIALS', 'Incorrect password');
      }
    }
  }

  try {
    return await withTransaction(ctx.pool, async (db) => {
      const row = await one<Row>(
        db,
        `UPDATE users SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`,
        params,
      );
      if (!row) throw new AppError('UNAUTHORIZED', 'Account no longer exists');
      if (emailChanged) {
        await db.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [id, currentTokenHash]);
      }
      return userDto(row);
    });
  } catch (err) {
    if (isPgError(err, '23505', 'users_email_lower_key')) {
      throw new AppError('EMAIL_TAKEN', 'An account with this email already exists', { email: 'Already in use' });
    }
    throw err;
  }
}

export async function deleteUser(ctx: AppContext, id: string, password: string): Promise<void> {
  // Verify first, outside any transaction: scrypt takes a few hundred ms and must not hold the row lock.
  const before = await one<Row>(ctx.pool, 'SELECT password_hash FROM users WHERE id = $1', [id]);
  if (!before) throw new AppError('UNAUTHORIZED', 'Account no longer exists');
  if (!(await verifyPassword(password, before.password_hash))) {
    throw new AppError('INVALID_CREDENTIALS', 'Incorrect password');
  }
  await withTransaction(ctx.pool, async (db) => {
    // Then lock and re-check. Booking creation locks the same user row first, so the two are serialised:
    // either the booking exists (409 here) or the account is gone (the booking request fails with 401/404).
    const user = await one<Row>(db, 'SELECT id, password_hash FROM users WHERE id = $1 FOR UPDATE', [id]);
    if (!user) throw new AppError('UNAUTHORIZED', 'Account no longer exists');
    if (user.password_hash !== before.password_hash) {
      throw new AppError('INVALID_CREDENTIALS', 'Incorrect password'); // changed while we were verifying
    }
    const active = await one(db, "SELECT 1 FROM bookings WHERE user_id = $1 AND status = 'active'", [id]);
    if (active) throw new AppError('ACTIVE_BOOKING_EXISTS', 'Return your active booking before deleting your account');
    await db.query('DELETE FROM users WHERE id = $1', [id]);
  });
}

// ---- settings ----

export interface SettingsPatch {
  returnReminders?: boolean;
  offers?: boolean;
  textSize?: 'normal' | 'large' | 'extraLarge';
  highContrast?: boolean;
  language?: 'en';
}

const SETTINGS_COLUMNS: Record<keyof SettingsPatch, string> = {
  returnReminders: 'return_reminders',
  offers: 'offers',
  textSize: 'text_size',
  highContrast: 'high_contrast',
  language: 'language',
};

export async function getSettings(ctx: AppContext, userId: string) {
  await ctx.pool.query('INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [userId]);
  const row = await one<Row>(ctx.pool, 'SELECT * FROM user_settings WHERE user_id = $1', [userId]);
  return settingsDto(row!);
}

export async function updateSettings(ctx: AppContext, userId: string, patch: SettingsPatch) {
  await ctx.pool.query('INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [userId]);
  const sets: string[] = [];
  const params: unknown[] = [userId];
  for (const key of Object.keys(SETTINGS_COLUMNS) as (keyof SettingsPatch)[]) {
    if (patch[key] === undefined) continue;
    params.push(patch[key]);
    sets.push(`${SETTINGS_COLUMNS[key]} = $${params.length}`);
  }
  if (sets.length === 0) return getSettings(ctx, userId);
  const row = await one<Row>(
    ctx.pool,
    `UPDATE user_settings SET ${sets.join(', ')} WHERE user_id = $1 RETURNING *`,
    params,
  );
  return settingsDto(row!);
}

// ---- cards (brand, last4 and expiry only; full numbers and CVC are never accepted) ----

export async function listCards(ctx: AppContext, userId: string) {
  const { rows } = await ctx.pool.query<Row>(
    'SELECT * FROM payment_cards WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC, id',
    [userId],
  );
  return rows.map(cardDto);
}

export async function addCard(
  ctx: AppContext,
  userId: string,
  input: { brand: string; last4: string; expMonth: number; expYear: number },
) {
  return withTransaction(ctx.pool, async (db) => {
    await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
    await db.query('UPDATE payment_cards SET is_default = false WHERE user_id = $1 AND is_default', [userId]);
    const row = await one<Row>(
      db,
      `INSERT INTO payment_cards (user_id, brand, last4, exp_month, exp_year, is_default)
       VALUES ($1, $2, $3, $4, $5, true) RETURNING *`,
      [userId, input.brand, input.last4, input.expMonth, input.expYear],
    );
    return cardDto(row!);
  });
}

export async function setDefaultCard(ctx: AppContext, userId: string, cardId: string) {
  return withTransaction(ctx.pool, async (db) => {
    await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
    const exists = await one(db, 'SELECT 1 FROM payment_cards WHERE id = $1 AND user_id = $2', [cardId, userId]);
    if (!exists) throw notFound('Card');
    await db.query('UPDATE payment_cards SET is_default = false WHERE user_id = $1 AND is_default', [userId]);
    const row = await one<Row>(db, 'UPDATE payment_cards SET is_default = true WHERE id = $1 RETURNING *', [cardId]);
    return cardDto(row!);
  });
}

export async function deleteCard(ctx: AppContext, userId: string, cardId: string): Promise<void> {
  await withTransaction(ctx.pool, async (db) => {
    await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
    const deleted = await one<Row>(
      db,
      'DELETE FROM payment_cards WHERE id = $1 AND user_id = $2 RETURNING is_default',
      [cardId, userId],
    );
    if (!deleted) throw notFound('Card');
    if (deleted.is_default) {
      await db.query(
        `UPDATE payment_cards SET is_default = true
          WHERE id = (SELECT id FROM payment_cards WHERE user_id = $1 ORDER BY created_at DESC, id LIMIT 1)`,
        [userId],
      );
    }
  });
}
