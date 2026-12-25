import { scryptSync, randomBytes } from 'node:crypto';
import request from 'supertest';
import { loadConfig, DEV_APP_SECRET, DEV_DATABASE_URL } from '../src/config';
import { createPool } from '../src/db/pool';
import { runMigrations } from '../src/db/migrate';
import { runSeed } from '../src/db/seed';
import { logPath } from '../src/http/accessLog';
import * as crypto from '../src/lib/crypto';
import { hashPassword, verifyPassword } from '../src/lib/crypto';
import { logDevResetCode } from '../src/logger';
import {
  RESET_MAX_CODES_PER_HOUR,
  RESET_MAX_GUESSES_PER_HOUR,
  RESET_RETENTION_MS,
  RESET_WINDOW_MS,
} from '../src/services/auth.service';
import { purgeExpired, startSweeper } from '../src/services/maintenance';
import { PASSWORD, bearer, registerUser, resetDb, setup, type TestEnv } from './helpers';

let env: TestEnv;
beforeAll(async () => {
  env = await setup();
});
afterAll(async () => {
  await env.close();
});
beforeEach(async () => {
  env.clock.now = new Date('2030-01-01T09:00:00.000Z');
});

const api = () => request(env.app);
const HOUR = 3600_000;

describe('fail closed on NODE_ENV', () => {
  it('refuses to start without NODE_ENV or with an unexpected value', () => {
    expect(() => loadConfig({})).toThrow(/NODE_ENV/);
    for (const v of ['', 'staging', 'Development', 'prod', ' production']) {
      expect(() => loadConfig({ NODE_ENV: v })).toThrow(/NODE_ENV/);
    }
  });

  it('only development and test may use the built-in APP_SECRET', () => {
    expect(loadConfig({ NODE_ENV: 'development' }).appSecret).toBe(DEV_APP_SECRET);
    expect(loadConfig({ NODE_ENV: 'test' }).appSecret).toBe(DEV_APP_SECRET);
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/APP_SECRET/);
    expect(() => loadConfig({ NODE_ENV: 'production', APP_SECRET: DEV_APP_SECRET })).toThrow(/APP_SECRET/);
    expect(() => loadConfig({ NODE_ENV: 'production', APP_SECRET: 'short-secret-0123456789' })).toThrow(/APP_SECRET/);
    expect(loadConfig({ NODE_ENV: 'production', APP_SECRET: 'x'.repeat(40), DATABASE_URL: 'postgres://u:p@db/x', CORS_ORIGINS: 'https://app.example.com' }).appSecret).toBe('x'.repeat(40));
  });

  it('requires DATABASE_URL in production and only falls back to the development database elsewhere', () => {
    const prod = { NODE_ENV: 'production', APP_SECRET: 'x'.repeat(40) };
    expect(() => loadConfig(prod)).toThrow(/DATABASE_URL/);
    expect(() => loadConfig({ ...prod, DATABASE_URL: '' })).toThrow(/DATABASE_URL/);
    expect(loadConfig({ ...prod, DATABASE_URL: 'postgres://u:p@db/x', CORS_ORIGINS: '' }).databaseUrl).toBe('postgres://u:p@db/x');
    expect(loadConfig({ NODE_ENV: 'development' }).databaseUrl).toBe(DEV_DATABASE_URL);
    expect(loadConfig({ NODE_ENV: 'test' }).databaseUrl).toBe(DEV_DATABASE_URL);
  });

  it('logs reset codes only for development and test', () => {
    const spy = jest.spyOn(console, 'info').mockImplementation(() => undefined);
    try {
      for (const v of [undefined, '', 'production', 'staging', 'Development']) logDevResetCode(v, 'a@b.dk', '123456');
      expect(spy).not.toHaveBeenCalled();
      logDevResetCode('development', 'a@b.dk', '123456');
      logDevResetCode('test', 'a@b.dk', '123456');
      expect(spy).toHaveBeenCalledTimes(2);
    } finally {
      spy.mockRestore();
    }
  });

  it('creates the demo user only for development and test', async () => {
    await resetDb(env.pool);
    for (const nodeEnv of [undefined, 'production', 'staging', '']) {
      expect((await runSeed(env.pool, { nodeEnv, demoPassword: 'Demo-test-pass-1' })).demoUser).toBe('skipped');
    }
    expect((await env.pool.query('SELECT count(*) FROM users')).rows[0].count).toBe('0');
    expect((await runSeed(env.pool, { nodeEnv: 'development', demoPassword: 'Demo-test-pass-1' })).demoUser).toBe('created');
  });
});

describe('TRUST_PROXY', () => {
  it('is a hop count; true/false keep working as 1/0', () => {
    const t = (v?: string) => loadConfig({ NODE_ENV: 'test', ...(v === undefined ? {} : { TRUST_PROXY: v }) }).trustProxy;
    expect([t(), t('false'), t('true'), t('0'), t('2')]).toEqual([0, 0, 1, 0, 2]);
    expect(() => t('-1')).toThrow(/TRUST_PROXY/);
    expect(() => t('lots')).toThrow(/TRUST_PROXY/);
  });
});

describe('rate limits are separate per route', () => {
  const limited = (extra: Record<string, string>) =>
    setup(
      {
        RATE_LIMIT_ENABLED: 'true',
        RATE_LIMIT_AUTH_MAX: '100',
        RATE_LIMIT_LOGIN_MAX: '3',
        RATE_LIMIT_FORGOT_MAX: '100',
        RATE_LIMIT_RESET_MAX: '100',
        RATE_LIMIT_ACCOUNT_MAX: '100',
        ...extra,
      },
      false,
    );

  it('failed logins block that login only, not register, forgot or reset', async () => {
    const l = await limited({});
    try {
      const email = `rl-${Date.now()}@example.com`;
      expect((await request(l.app).post('/api/auth/register').send({ name: 'R', email, password: PASSWORD })).status).toBe(201);
      const login = (e: string) => request(l.app).post('/api/auth/login').send({ email: e, password: 'wrong-password' });
      expect([(await login(email)).status, (await login(email)).status, (await login(email)).status]).toEqual([401, 401, 401]);
      const blocked = await login(email.toUpperCase()); // normalised: same bucket
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe('RATE_LIMITED');

      expect((await login('someone-else@example.com')).status).toBe(401); // other email, same IP
      expect((await request(l.app).post('/api/auth/forgot-password').send({ email })).status).toBe(202);
      const reset = await request(l.app).post('/api/auth/reset-password').send({ email, code: '000000', password: 'brand-new-pass-1' });
      expect(reset.status).toBe(400);
      expect(reset.body.error.code).toBe('VALIDATION_ERROR');
      expect((await request(l.app).post('/api/auth/register').send({ name: 'R2', email: `b-${email}`, password: PASSWORD })).status).toBe(201);
    } finally {
      await l.close();
    }
  });

  it('successful logins do not use up the per-email budget', async () => {
    const l = await limited({});
    try {
      const { email } = await registerUser(l);
      for (let i = 0; i < 6; i += 1) {
        expect((await request(l.app).post('/api/auth/login').send({ email, password: PASSWORD })).status).toBe(200);
      }
    } finally {
      await l.close();
    }
  });

  it('forgot-password and reset-password have their own caps', async () => {
    const l = await limited({ RATE_LIMIT_FORGOT_MAX: '2', RATE_LIMIT_RESET_MAX: '2' });
    try {
      const forgot = () => request(l.app).post('/api/auth/forgot-password').send({ email: 'nobody@example.com' });
      const reset = () => request(l.app).post('/api/auth/reset-password').send({ email: 'nobody@example.com', code: '000000', password: 'brand-new-pass-1' });
      expect([(await forgot()).status, (await forgot()).status, (await forgot()).status]).toEqual([202, 202, 429]);
      expect([(await reset()).status, (await reset()).status, (await reset()).status]).toEqual([400, 400, 429]);
      expect((await request(l.app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'x' })).status).toBe(401);
    } finally {
      await l.close();
    }
  });

  it('DELETE /me and email changes are throttled per signed-in user, apart from login', async () => {
    const l = await limited({ RATE_LIMIT_ACCOUNT_MAX: '2' });
    try {
      const a = await registerUser(l);
      const b = await registerUser(l);
      const del = (token: string) => request(l.app).delete('/api/me').set(bearer(token)).send({ password: 'wrong-password' });
      expect([(await del(a.token)).status, (await del(a.token)).status, (await del(a.token)).status]).toEqual([401, 401, 429]);
      expect((await del(b.token)).status).toBe(401); // another user is unaffected
      expect((await request(l.app).post('/api/auth/login').send({ email: a.email, password: PASSWORD })).status).toBe(200);

      const change = (token: string) =>
        request(l.app).patch('/api/me').set(bearer(token)).send({ email: 'x-change@example.com', currentPassword: 'wrong-password' });
      expect([(await change(b.token)).status, (await change(b.token)).status, (await change(b.token)).status]).toEqual([401, 401, 429]);
      expect((await request(l.app).patch('/api/me').set(bearer(b.token)).send({ name: 'Still works' })).status).toBe(200);
    } finally {
      await l.close();
    }
  });

  it('IPv6 clients are bucketed by prefix, and X-Forwarded-For counts only when TRUST_PROXY > 0', async () => {
    const trusting = await limited({ RATE_LIMIT_AUTH_MAX: '2', TRUST_PROXY: '1' });
    try {
      const hit = (ip: string) => request(trusting.app).post('/api/auth/register').set('X-Forwarded-For', ip).send({});
      expect((await hit('2001:db8:1:1::1')).status).toBe(400);
      expect((await hit('2001:db8:1:1::2')).status).toBe(400);
      expect((await hit('2001:db8:1:1:ffff::9')).status).toBe(429); // same prefix: rotating the host part does not help
      expect((await hit('203.0.113.7')).status).toBe(400); // a different client has its own bucket
    } finally {
      await trusting.close();
    }
    const ignoring = await limited({ RATE_LIMIT_AUTH_MAX: '2', TRUST_PROXY: '0' });
    try {
      const hit = (ip: string) => request(ignoring.app).post('/api/auth/register').set('X-Forwarded-For', ip).send({});
      expect([(await hit('203.0.113.1')).status, (await hit('203.0.113.2')).status, (await hit('203.0.113.3')).status]).toEqual([400, 400, 429]);
    } finally {
      await ignoring.close();
    }
  });
});

describe('password reset budgets per account (A5)', () => {
  let logSpy: jest.SpyInstance;
  beforeEach(() => {
    logSpy = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  });
  afterEach(() => logSpy.mockRestore());

  const codes = () => logSpy.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('password reset code')).map((l) => /: (\d{6})$/.exec(l)![1]!);
  const forgot = (email: string) => api().post('/api/auth/forgot-password').send({ email });
  const reset = (email: string, code: string, password = 'brand-new-pass-1') => api().post('/api/auth/reset-password').send({ email, code, password });
  const wrongFor = (code: string) => (code === '000000' ? '111111' : '000000');

  it('issues at most 5 codes per hour per account and always answers 202', async () => {
    const { email } = await registerUser(env);
    const answers = [];
    for (let i = 0; i < RESET_MAX_CODES_PER_HOUR + 3; i += 1) answers.push(await forgot(email));
    expect(answers.every((r) => r.status === 202 && JSON.stringify(r.body) === '{"ok":true}')).toBe(true);
    expect(codes()).toHaveLength(RESET_MAX_CODES_PER_HOUR);
    const unknown = await forgot('ghost-a5@example.com');
    expect([unknown.status, unknown.body]).toEqual([answers[7]!.status, answers[7]!.body]);

    env.clock.now = new Date(env.clock.now.getTime() + RESET_WINDOW_MS + 1000); // an hour later the budget is back
    await forgot(email);
    expect(codes()).toHaveLength(RESET_MAX_CODES_PER_HOUR + 1);
  });

  it('concurrent forgot-password requests cannot exceed the code budget', async () => {
    const { email } = await registerUser(env);
    await Promise.all(Array.from({ length: 12 }, () => forgot(email)));
    expect((await env.pool.query('SELECT count(*) FROM password_resets pr JOIN users u ON u.id = pr.user_id WHERE u.email = $1', [email])).rows[0].count).toBe(String(RESET_MAX_CODES_PER_HOUR));
  });

  it('allows 10 wrong guesses per hour summed over all codes; a fresh code does not refill it', async () => {
    const { email } = await registerUser(env);
    let expectedGuesses = 0;
    for (let round = 0; round < 2; round += 1) {
      await forgot(email);
      const code = codes().at(-1)!;
      for (let i = 0; i < 5; i += 1) {
        expect((await reset(email, wrongFor(code))).status).toBe(400);
        expectedGuesses += 1;
      }
    }
    expect(expectedGuesses).toBe(RESET_MAX_GUESSES_PER_HOUR);
    await forgot(email); // third code, zero guesses used on it
    const good = codes().at(-1)!;
    const blocked = await reset(email, good);
    expect(blocked.status).toBe(400);
    const unknown = await reset('ghost-a5@example.com', good);
    expect(blocked.body).toEqual(unknown.body); // indistinguishable from "unknown account"
    expect((await api().post('/api/auth/login').send({ email, password: PASSWORD })).status).toBe(200); // password unchanged

    env.clock.now = new Date(env.clock.now.getTime() + RESET_WINDOW_MS + 1000);
    await forgot(email);
    expect((await reset(email, codes().at(-1)!)).status).toBe(204);
  });

  it('purging does not refill the budgets', async () => {
    const { email } = await registerUser(env);
    for (let i = 0; i < RESET_MAX_CODES_PER_HOUR; i += 1) await forgot(email);
    const before = codes().length;
    const purged = await purgeExpired(env.pool, new Date(env.clock.now.getTime() + 2 * HOUR)); // codes are long expired
    expect(purged.resets).toBe(0);
    env.clock.now = new Date(env.clock.now.getTime() + 20 * 60_000);
    await forgot(email);
    expect(codes()).toHaveLength(before); // still throttled
    expect(RESET_RETENTION_MS).toBeGreaterThan(RESET_WINDOW_MS);
  });
});

describe('housekeeping sweep', () => {
  it('purges expired sessions and password resets older than the retention, nothing else', async () => {
    await resetDb(env.pool);
    const { user } = await registerUser(env); // live session, expires 30 days after the fake clock
    const insertSession = (hash: string, expiresAt: Date) =>
      env.pool.query('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)', [user.id, hash, expiresAt]);
    await insertSession('expired-1', new Date(env.clock.now.getTime() - HOUR));
    await insertSession('live-1', new Date(env.clock.now.getTime() + HOUR));
    const insertReset = (created: Date) =>
      env.pool.query("INSERT INTO password_resets (user_id, code_hash, expires_at, created_at) VALUES ($1, 'h', $2, $3)", [user.id, created, created]);
    await insertReset(new Date(env.clock.now.getTime() - RESET_RETENTION_MS - HOUR));
    await insertReset(new Date(env.clock.now.getTime() - HOUR));

    const out = await purgeExpired(env.pool, env.clock.now);
    expect(out).toEqual({ sessions: 1, resets: 1 });
    const hashes = (await env.pool.query('SELECT token_hash FROM sessions')).rows.map((r) => r.token_hash);
    expect(hashes).toContain('live-1');
    expect(hashes).not.toContain('expired-1');
    expect(hashes).toHaveLength(2); // the registered session and live-1
    expect((await env.pool.query('SELECT count(*) FROM password_resets')).rows[0].count).toBe('1');
  });

  it('runs at start and on an interval, without keeping the process alive, until stopped', async () => {
    jest.useFakeTimers();
    try {
      const task = jest.fn(async () => undefined);
      const setIntervalSpy = jest.spyOn(global, 'setInterval');
      const stop = startSweeper(task, 1000);
      expect(task).toHaveBeenCalledTimes(1); // startup sweep
      const timer = setIntervalSpy.mock.results[0]!.value as NodeJS.Timeout;
      expect(timer.hasRef()).toBe(false); // unref'd
      await jest.advanceTimersByTimeAsync(3000);
      expect(task).toHaveBeenCalledTimes(4);
      stop();
      await jest.advanceTimersByTimeAsync(5000);
      expect(task).toHaveBeenCalledTimes(4);
      setIntervalSpy.mockRestore();
    } finally {
      jest.useRealTimers();
    }
  });

  it('survives a failing sweep', async () => {
    jest.useFakeTimers();
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const task = jest.fn().mockRejectedValue(new Error('db down'));
      const stop = startSweeper(task, 1000);
      await jest.advanceTimersByTimeAsync(2500);
      expect(task).toHaveBeenCalledTimes(3);
      stop();
    } finally {
      errSpy.mockRestore();
      jest.useRealTimers();
    }
  });

  it('migration 002 is applied', async () => {
    const { rows } = await env.pool.query('SELECT name FROM schema_migrations');
    expect(rows.map((r) => r.name)).toContain('002_housekeeping_indexes.sql');
    expect(await runMigrations(env.pool)).toEqual([]);
    const idx = await env.pool.query("SELECT indexname FROM pg_indexes WHERE indexname IN ('sessions_expires_idx', 'password_resets_user_created_idx')");
    expect(idx.rowCount).toBe(2);
  });
});

describe('access log', () => {
  it('logs the full original path without the query string', async () => {
    expect(logPath('/api/cars?q=secret&token=abc')).toBe('/api/cars');
    expect(logPath('/api/cars/abc')).toBe('/api/cars/abc');
    const dev = await setup({ NODE_ENV: 'development' }, false);
    const spy = jest.spyOn(console, 'info').mockImplementation(() => undefined);
    try {
      await request(dev.app).get('/api/cars?q=secret-search');
      await request(dev.app).post('/api/auth/login?password=hunter2').send({ email: 'a@b.dk', password: 'x' });
      await new Promise((r) => setTimeout(r, 100)); // the log line is written when the response has finished
      const lines = spy.mock.calls.map((c) => String(c[0]));
      expect(lines.some((l) => /^GET \/api\/cars 200 \d+ms$/.test(l))).toBe(true);
      expect(lines.some((l) => /^POST \/api\/auth\/login 401 \d+ms$/.test(l))).toBe(true);
      expect(lines.join('\n')).not.toMatch(/secret-search|hunter2|\?/);
    } finally {
      spy.mockRestore();
      await dev.close();
    }
  });
});

describe('database pool', () => {
  it('sets connection, statement and idle-in-transaction timeouts', async () => {
    expect((env.pool as unknown as { options: Record<string, unknown> }).options).toMatchObject({
      connectionTimeoutMillis: 5000,
      statement_timeout: 15000,
      idle_in_transaction_session_timeout: 15000,
    });
    expect((await env.pool.query('SHOW statement_timeout')).rows[0].statement_timeout).toBe('15s');
    expect((await env.pool.query('SHOW idle_in_transaction_session_timeout')).rows[0].idle_in_transaction_session_timeout).toBe('15s');
  });

  it('enforces them', async () => {
    const pool = createPool(env.config.databaseUrl, 1, { connectionTimeoutMillis: 150, statementTimeoutMillis: 200, idleInTransactionMillis: 200 });
    try {
      await expect(pool.query('SELECT pg_sleep(2)')).rejects.toMatchObject({ code: '57014' });
      const held = await pool.connect();
      await expect(pool.connect()).rejects.toThrow(/timeout/i);
      await held.query('BEGIN');
      await new Promise((r) => setTimeout(r, 500));
      await expect(held.query('SELECT 1')).rejects.toBeDefined(); // the server ended the idle transaction
      held.release(true);
    } finally {
      await pool.end();
    }
  });
});

describe('password hashing', () => {
  it('uses N=2^15, r=8, p=3 for new hashes and still verifies older ones', async () => {
    const fresh = await hashPassword('s3cret-pass-1');
    expect(fresh.startsWith('scrypt$32768$8$3$')).toBe(true);
    expect(await verifyPassword('s3cret-pass-1', fresh)).toBe(true);
    expect(await verifyPassword('s3cret-pass-2', fresh)).toBe(false);

    const salt = randomBytes(16);
    const key = scryptSync('old-password-1', salt, 64, { N: 16384, r: 8, p: 1 });
    const old = `scrypt$16384$8$1$${salt.toString('base64')}$${key.toString('base64')}`;
    expect(await verifyPassword('old-password-1', old)).toBe(true);
    expect(await verifyPassword('old-password-2', old)).toBe(false);
  });

  it('an account with an old-format hash can still log in', async () => {
    const { email, user } = await registerUser(env);
    const salt = randomBytes(16);
    const key = scryptSync(PASSWORD, salt, 64, { N: 16384, r: 8, p: 1 });
    await env.pool.query('UPDATE users SET password_hash = $2 WHERE id = $1', [user.id, `scrypt$16384$8$1$${salt.toString('base64')}$${key.toString('base64')}`]);
    expect((await api().post('/api/auth/login').send({ email, password: PASSWORD })).status).toBe(200);
  });
});

describe('account deletion does not hold the row lock while hashing', () => {
  it('the user row is lockable while the password is being verified', async () => {
    const { token, user } = await registerUser(env);
    const original = crypto.verifyPassword;
    let lockable: boolean | undefined;
    const spy = jest.spyOn(crypto, 'verifyPassword').mockImplementation(async (...args) => {
      const client = await env.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE NOWAIT', [user.id]);
        lockable = true;
      } catch {
        lockable = false;
      } finally {
        await client.query('ROLLBACK').catch(() => undefined);
        client.release();
      }
      return original(...args);
    });
    try {
      const res = await api().delete('/api/me').set(bearer(token)).send({ password: PASSWORD });
      expect(res.status).toBe(204);
      expect(lockable).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  it('refuses when the password changes while it is being verified, and keeps the account', async () => {
    const { token, user } = await registerUser(env);
    const original = crypto.verifyPassword;
    const spy = jest.spyOn(crypto, 'verifyPassword').mockImplementation(async (...args) => {
      const ok = await original(...args);
      // Someone resets the password between the check and the delete.
      await env.pool.query('UPDATE users SET password_hash = $2 WHERE id = $1', [user.id, await hashPassword('another-pass-77')]);
      return ok;
    });
    try {
      const res = await api().delete('/api/me').set(bearer(token)).send({ password: PASSWORD });
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      const { rowCount } = await env.pool.query('SELECT 1 FROM users WHERE id = $1', [user.id]);
      expect(rowCount).toBe(1);
    } finally {
      spy.mockRestore();
    }
  });
});
