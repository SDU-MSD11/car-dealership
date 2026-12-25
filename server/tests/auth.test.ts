import request from 'supertest';
import { createApp } from '../src/app';
import { sha256 } from '../src/lib/crypto';
import { PASSWORD, bearer, registerUser, setup, type TestEnv } from './helpers';

let env: TestEnv;
beforeAll(async () => {
  env = await setup();
});
afterAll(async () => {
  await env.close();
});

const api = () => request(env.app);

describe('register', () => {
  it('creates an account and returns a token and user without secrets', async () => {
    const res = await api().post('/api/auth/register').send({ name: ' Ida ', email: 'Ida@Example.com', password: PASSWORD });
    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Ida',
      email: 'ida@example.com',
      phone: null,
      licenceValidUntil: null,
      points: 0,
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);
  });

  it('stores only the SHA-256 of the session token and a scrypt password hash', async () => {
    const { token, email } = await registerUser(env);
    const { rows } = await env.pool.query('SELECT token_hash FROM sessions');
    expect(rows.map((r) => r.token_hash)).toContain(sha256(token));
    expect(rows.map((r) => r.token_hash)).not.toContain(token);
    const user = await env.pool.query('SELECT password_hash FROM users WHERE email = $1', [email]);
    expect(user.rows[0].password_hash).toMatch(/^scrypt\$/);
    expect(user.rows[0].password_hash).not.toContain(PASSWORD);
  });

  it('rejects a duplicate email regardless of case with EMAIL_TAKEN', async () => {
    const { email } = await registerUser(env);
    const res = await api().post('/api/auth/register').send({ name: 'X', email: email.toUpperCase(), password: PASSWORD });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('validates input strictly', async () => {
    const short = await api().post('/api/auth/register').send({ name: 'A', email: 'a@b.dk', password: 'short' });
    expect(short.status).toBe(400);
    expect(short.body.error.code).toBe('VALIDATION_ERROR');
    expect(short.body.error.fields.password).toBeDefined();

    const extra = await api().post('/api/auth/register').send({ name: 'A', email: 'a@b.dk', password: PASSWORD, points: 99999 });
    expect(extra.status).toBe(400);
    expect(extra.body.error.fields.points).toBeDefined();

    const badEmail = await api().post('/api/auth/register').send({ name: 'A', email: 'nope', password: PASSWORD });
    expect(badEmail.status).toBe(400);
    const noBody = await api().post('/api/auth/register');
    expect(noBody.status).toBe(400);
  });
});

describe('login and logout', () => {
  it('logs in, returns the same error for unknown email and wrong password', async () => {
    const { email } = await registerUser(env);
    const ok = await api().post('/api/auth/login').send({ email: email.toUpperCase(), password: PASSWORD });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toEqual(expect.any(String));

    const wrong = await api().post('/api/auth/login').send({ email, password: 'wrong-password' });
    const unknown = await api().post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('logout revokes only that session', async () => {
    const { token, email } = await registerUser(env);
    const second = await api().post('/api/auth/login').send({ email, password: PASSWORD });
    expect((await api().post('/api/auth/logout').set(bearer(token))).status).toBe(204);
    expect((await api().get('/api/me').set(bearer(token))).status).toBe(401);
    expect((await api().get('/api/me').set(bearer(second.body.token))).status).toBe(200);
  });

  it('requires a valid token and expires sessions after 30 days', async () => {
    expect((await api().get('/api/me')).status).toBe(401);
    expect((await api().get('/api/me').set(bearer('x'.repeat(43)))).status).toBe(401);
    expect((await api().get('/api/me').set({ Authorization: 'Basic abc' })).status).toBe(401);

    const { token } = await registerUser(env);
    expect((await api().get('/api/me').set(bearer(token))).status).toBe(200);
    const before = env.clock.now;
    env.clock.now = new Date(before.getTime() + 31 * 24 * 3600_000);
    try {
      expect((await api().get('/api/me').set(bearer(token))).status).toBe(401);
    } finally {
      env.clock.now = before;
    }
  });
});

describe('password reset', () => {
  let logSpy: jest.SpyInstance;
  beforeEach(() => {
    logSpy = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  });
  afterEach(() => logSpy.mockRestore());

  const lastCode = (): string => {
    const lines = logSpy.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('password reset code'));
    return /: (\d{6})$/.exec(lines[lines.length - 1]!)![1]!;
  };

  it('answers 202 for known and unknown emails and never returns the code', async () => {
    const { email } = await registerUser(env);
    const known = await api().post('/api/auth/forgot-password').send({ email });
    const unknown = await api().post('/api/auth/forgot-password').send({ email: 'ghost@example.com' });
    expect(known.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(known.body).toEqual({ ok: true });
    expect(unknown.body).toEqual({ ok: true });
    expect(JSON.stringify(known.body)).not.toContain(lastCode());
    // only the known email produced a (dev) log line
    expect(logSpy.mock.calls.filter((c) => String(c[0]).includes('ghost@')).length).toBe(0);
  });

  it('stores the code hashed, resets the password, revokes sessions and burns the code', async () => {
    const { token, email } = await registerUser(env);
    await api().post('/api/auth/forgot-password').send({ email });
    const code = lastCode();
    const stored = await env.pool.query('SELECT code_hash FROM password_resets');
    expect(stored.rows.every((r) => r.code_hash !== code && r.code_hash.length === 64)).toBe(true);

    const reset = await api().post('/api/auth/reset-password').send({ email, code, password: 'brand-new-pass-1' });
    expect(reset.status).toBe(204);
    expect((await api().get('/api/me').set(bearer(token))).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ email, password: PASSWORD })).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ email, password: 'brand-new-pass-1' })).status).toBe(200);

    const again = await api().post('/api/auth/reset-password').send({ email, code, password: 'another-pass-123' });
    expect(again.status).toBe(400);
  });

  it('locks the code after 5 wrong attempts, even if the right code is then used', async () => {
    const { email } = await registerUser(env);
    await api().post('/api/auth/forgot-password').send({ email });
    const code = lastCode();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i += 1) {
      const res = await api().post('/api/auth/reset-password').send({ email, code: wrong, password: 'brand-new-pass-1' });
      expect(res.status).toBe(400);
    }
    const res = await api().post('/api/auth/reset-password').send({ email, code, password: 'brand-new-pass-1' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Invalid or expired code');
  });

  it('rejects expired codes and unknown emails with the same error', async () => {
    const { email } = await registerUser(env);
    await api().post('/api/auth/forgot-password').send({ email });
    const code = lastCode();
    const before = env.clock.now;
    env.clock.now = new Date(before.getTime() + 16 * 60_000);
    let expired;
    try {
      expired = await api().post('/api/auth/reset-password').send({ email, code, password: 'brand-new-pass-1' });
    } finally {
      env.clock.now = before;
    }
    const unknown = await api().post('/api/auth/reset-password').send({ email: 'ghost@example.com', code, password: 'brand-new-pass-1' });
    expect(expired.status).toBe(400);
    expect(expired.body).toEqual(unknown.body);
  });

  it('a newer code invalidates the previous one', async () => {
    const { email } = await registerUser(env);
    await api().post('/api/auth/forgot-password').send({ email });
    const first = lastCode();
    await api().post('/api/auth/forgot-password').send({ email });
    const second = lastCode();
    if (first !== second) {
      const res = await api().post('/api/auth/reset-password').send({ email, code: first, password: 'brand-new-pass-1' });
      expect(res.status).toBe(400);
    }
    const ok = await api().post('/api/auth/reset-password').send({ email, code: second, password: 'brand-new-pass-1' });
    expect(ok.status).toBe(204);
  });

  it('does not log the code in production', async () => {
    const prod = await setup({ NODE_ENV: 'production', APP_SECRET: 'p'.repeat(40) }, false);
    try {
      const { token, user } = await registerUser(prod);
      expect(token).toBeTruthy();
      logSpy.mockClear();
      await request(prod.app).post('/api/auth/forgot-password').send({ email: user.email });
      expect(logSpy.mock.calls.some((c) => String(c[0]).includes('reset code'))).toBe(false);
    } finally {
      await prod.close();
    }
  });
});

describe('profile', () => {
  it('reads, updates and validates the profile', async () => {
    const { token } = await registerUser(env);
    const patched = await api()
      .patch('/api/me')
      .set(bearer(token))
      .send({ name: 'New Name', phone: '+45 12 34 56 78', licenceValidUntil: 2032 });
    expect(patched.status).toBe(200);
    expect(patched.body.user).toMatchObject({ name: 'New Name', phone: '+45 12 34 56 78', licenceValidUntil: 2032 });
    expect((await api().patch('/api/me').set(bearer(token)).send({ points: 5 })).status).toBe(400);
    expect((await api().patch('/api/me').set(bearer(token)).send({ licenceValidUntil: 1800 })).status).toBe(400);
  });

  it('rejects changing to an email that is taken', async () => {
    const a = await registerUser(env);
    const b = await registerUser(env);
    const res = await api().patch('/api/me').set(bearer(b.token)).send({ email: a.email, currentPassword: PASSWORD });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('deletes the account only with the right password', async () => {
    const { token, email } = await registerUser(env);
    expect((await api().delete('/api/me').set(bearer(token)).send({ password: 'wrong-password' })).status).toBe(401);
    expect((await api().delete('/api/me').set(bearer(token)).send({ password: PASSWORD })).status).toBe(204);
    expect((await api().get('/api/me').set(bearer(token))).status).toBe(401);
    const gone = await env.pool.query('SELECT 1 FROM users WHERE email = $1', [email]);
    expect(gone.rowCount).toBe(0);
  });

  it('keeps settings per user with defaults and partial updates', async () => {
    const { token } = await registerUser(env);
    const defaults = await api().get('/api/me/settings').set(bearer(token));
    expect(defaults.body.settings).toEqual({
      returnReminders: true,
      offers: false,
      textSize: 'normal',
      highContrast: false,
      language: 'en',
    });
    const patched = await api().patch('/api/me/settings').set(bearer(token)).send({ textSize: 'large', highContrast: true });
    expect(patched.body.settings).toMatchObject({ textSize: 'large', highContrast: true, returnReminders: true });
    expect((await api().patch('/api/me/settings').set(bearer(token)).send({ textSize: 'huge' })).status).toBe(400);
  });
});

describe('http hardening', () => {
  it('turns malformed ids into 404 and bad JSON into 400, never 500', async () => {
    const { token } = await registerUser(env);
    for (const path of ['/api/cars/not-a-uuid', '/api/cars/1%27%20OR%201=1', '/api/bookings/xyz', '/api/me/cards/123']) {
      const res = await api().get(path).set(bearer(token));
      expect([404]).toContain(res.status);
    }
    expect((await api().post('/api/rewards/abc/redeem').set(bearer(token))).status).toBe(404);
    const bad = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email": ');
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    expect((await api().get('/api/nope')).status).toBe(404);
  });

  it('rejects oversized bodies', async () => {
    const res = await api().post('/api/support/messages').send({ message: 'x'.repeat(40_000), name: 'A', email: 'a@b.dk' });
    expect(res.status).toBe(400);
  });

  it('never leaks internals on a 500', async () => {
    const broken = createApp({
      pool: { query: async () => { throw new Error('secret connection string postgres://u:p@host'); } } as never,
      config: env.config,
    });
    const res = await request(broken).get('/api/cars');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  });

  it('applies CORS allow-list and security headers', async () => {
    const allowed = await api().get('/api/health').set('Origin', 'http://localhost:8081');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:8081');
    const denied = await api().get('/api/health').set('Origin', 'http://evil.example');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
    expect(allowed.headers['x-powered-by']).toBeUndefined();
    expect(allowed.headers['x-content-type-options']).toBe('nosniff');
  });

  it('rate limits auth routes when enabled', async () => {
    const limited = await setup({ RATE_LIMIT_ENABLED: 'true', RATE_LIMIT_AUTH_MAX: '3' }, false);
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 5; i += 1) {
        statuses.push((await request(limited.app).post('/api/auth/login').send({ email: 'a@b.dk', password: 'x' })).status);
      }
      expect(statuses).toEqual([401, 401, 401, 429, 429]);
      const res = await request(limited.app).post('/api/auth/login').send({ email: 'a@b.dk', password: 'x' });
      expect(res.body.error.code).toBe('RATE_LIMITED');
    } finally {
      await limited.close();
    }
  });
});
