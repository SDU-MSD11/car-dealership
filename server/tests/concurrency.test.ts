import request from 'supertest';
import { PASSWORD, PLATES, addCard, bearer, book, carId, grantPoints, redeem, registerUser, resetDb, setup, window, zoneId, type TestEnv } from './helpers';

let env: TestEnv;
beforeAll(async () => {
  env = await setup();
});
afterAll(async () => {
  await env.close();
});
beforeEach(async () => {
  await resetDb(env.pool);
  env.clock.now = new Date('2030-01-01T09:00:00.000Z');
});

const api = () => request(env.app);

describe('concurrency', () => {
  it('many users booking the same car at once: exactly one succeeds', async () => {
    const users = await Promise.all(Array.from({ length: 8 }, () => registerUser(env)));
    const cardIds = await Promise.all(users.map((u) => addCard(env, u.token)));
    const car = await carId(env, PLATES.yaris);
    const zone = await zoneId(env, 'Zone B');
    const results = await Promise.all(
      users.map((u, i) =>
        api().post('/api/bookings').set(bearer(u.token)).send({ carId: car, dropoffZoneId: zone, cardId: cardIds[i]!.id, ...window(env, 48) }),
      ),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(7);
    expect(results.filter((r) => r.status === 409).every((r) => r.body.error.code === 'CAR_UNAVAILABLE')).toBe(true);
    const active = await env.pool.query("SELECT count(*) FROM bookings WHERE car_id = $1 AND status = 'active'", [car]);
    expect(active.rows[0].count).toBe('1');
  });

  it('one user booking two cars at once gets exactly one booking', async () => {
    const { token } = await registerUser(env);
    const card = await addCard(env, token);
    const zone = await zoneId(env, 'Zone B');
    const attempt = async (plate: string) =>
      api().post('/api/bookings').set(bearer(token)).send({ carId: await carId(env, plate), dropoffZoneId: zone, cardId: card.id, ...window(env, 24) });
    const results = await Promise.all([PLATES.yaris, PLATES.niro, PLATES.fiat, 'DK 55 120'].map(attempt));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409 && r.body.error.code === 'ACTIVE_BOOKING_EXISTS')).toHaveLength(3);
  });

  it('concurrent redeems never take points below zero', async () => {
    const { token, user } = await registerUser(env);
    await grantPoints(env, user.id, 300);
    const results = await Promise.all(Array.from({ length: 6 }, () => redeem(env, token, 'discount50')));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409 && r.body.error.code === 'NOT_ENOUGH_POINTS')).toHaveLength(5);
    const row = await env.pool.query('SELECT points, (SELECT count(*) FROM user_rewards WHERE user_id = $1) AS n FROM users WHERE id = $1', [user.id]);
    expect(row.rows[0]).toEqual({ points: 0, n: '1' });
  });

  it('concurrent redeems with a larger balance succeed only as often as it affords', async () => {
    const { token, user } = await registerUser(env);
    await grantPoints(env, user.id, 1250);
    const results = await Promise.all(Array.from({ length: 6 }, () => redeem(env, token, 'discount50')));
    expect(results.filter((r) => r.status === 200)).toHaveLength(4);
    const row = await env.pool.query('SELECT points FROM users WHERE id = $1', [user.id]);
    expect(row.rows[0].points).toBe(50);
  });

  it('concurrent returns of one booking award the points once', async () => {
    const { token } = await registerUser(env);
    const created = await book(env, token, PLATES.yaris, 72);
    const id = created.body.booking.id;
    env.clock.now = new Date(env.clock.now.getTime() + 72 * 3600_000); // the whole booked period was used
    const results = await Promise.all(Array.from({ length: 6 }, () => api().post(`/api/bookings/${id}/return`).set(bearer(token))));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(new Set(results.map((r) => r.body.booking.returnedAt)).size).toBe(1);
    expect((await api().get('/api/me').set(bearer(token))).body.user.points).toBe(104);
  });

  it('a reward is consumed by at most one booking even when a user races themselves', async () => {
    const { token, user } = await registerUser(env);
    await grantPoints(env, user.id, 300);
    await redeem(env, token, 'discount50');
    const card = await addCard(env, token);
    const zone = await zoneId(env, 'Zone B');
    const attempt = async (plate: string) =>
      api().post('/api/bookings').set(bearer(token)).send({ carId: await carId(env, plate), dropoffZoneId: zone, cardId: card.id, ...window(env, 24) });
    const results = await Promise.all([attempt(PLATES.yaris), attempt(PLATES.fiat)]);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    const used = await env.pool.query('SELECT count(*) FROM user_rewards WHERE user_id = $1 AND consumed_at IS NOT NULL', [user.id]);
    expect(used.rows[0].count).toBe('1');
  });

  it('two concurrent password resets with the correct code: exactly one succeeds', async () => {
    const spy = jest.spyOn(console, 'info').mockImplementation(() => undefined);
    try {
      const { email } = await registerUser(env);
      await api().post('/api/auth/forgot-password').send({ email });
      const line = spy.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('password reset code')).at(-1)!;
      const code = /: (\d{6})$/.exec(line)![1]!;
      const attempt = (password: string) => api().post('/api/auth/reset-password').send({ email, code, password });
      const results = await Promise.all([attempt('first-new-pass-1'), attempt('second-new-pass-2')]);
      expect(results.map((r) => r.status).sort()).toEqual([204, 400]);
      const winner = results[0]!.status === 204 ? 'first-new-pass-1' : 'second-new-pass-2';
      const loser = winner === 'first-new-pass-1' ? 'second-new-pass-2' : 'first-new-pass-1';
      expect((await api().post('/api/auth/login').send({ email, password: winner })).status).toBe(200);
      expect((await api().post('/api/auth/login').send({ email, password: loser })).status).toBe(401);
    } finally {
      spy.mockRestore();
    }
  });

  it('concurrent registrations with the same email: one 201, one EMAIL_TAKEN, one account', async () => {
    const email = `race-${Date.now()}@example.com`;
    const results = await Promise.all(
      [email, email.toUpperCase()].map((e) => api().post('/api/auth/register').send({ name: 'Racer', email: e, password: PASSWORD })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(results.find((r) => r.status === 409)!.body.error.code).toBe('EMAIL_TAKEN');
    expect((await env.pool.query('SELECT count(*) FROM users WHERE lower(email) = $1', [email])).rows[0].count).toBe('1');
    expect((await env.pool.query('SELECT count(*) FROM sessions')).rows[0].count).toBe('1'); // the loser left nothing behind
    expect((await env.pool.query('SELECT count(*) FROM user_settings')).rows[0].count).toBe('1');
  });

  it('deleting an account while booking: either the booking wins (409) or the account is gone, never an orphan or a 500', async () => {
    const zone = await zoneId(env, 'Zone B');
    const car = await carId(env, PLATES.yaris);
    const outcomes = new Set<string>();
    for (let i = 0; i < 6; i += 1) {
      const { token, user } = await registerUser(env);
      const card = await addCard(env, token);
      // Stagger the booking so the race lands on different sides of the delete's lock.
      const booking = new Promise<request.Response>((resolve) =>
        setTimeout(() => resolve(api().post('/api/bookings').set(bearer(token)).send({ carId: car, dropoffZoneId: zone, cardId: card.id, ...window(env, 24) })), i * 70),
      );
      const [del, book] = await Promise.all([api().delete('/api/me').set(bearer(token)).send({ password: PASSWORD }), booking]);
      expect([204, 409]).toContain(del.status);
      expect([201, 401, 404]).toContain(book.status);
      const stored = await env.pool.query("SELECT count(*) FROM bookings WHERE user_id = $1", [user.id]);
      if (del.status === 204) {
        expect([401, 404]).toContain(book.status);
        expect(stored.rows[0].count).toBe('0');
        expect((await env.pool.query('SELECT 1 FROM users WHERE id = $1', [user.id])).rowCount).toBe(0);
      } else {
        expect(del.body.error.code).toBe('ACTIVE_BOOKING_EXISTS');
        expect(book.status).toBe(201);
        expect(stored.rows[0].count).toBe('1');
        await api().post(`/api/bookings/${book.body.booking.id}/return`).set(bearer(token)); // free the car for the next round
      }
      outcomes.add(del.status === 204 ? 'deleted' : 'kept');
      const orphans = await env.pool.query('SELECT count(*) FROM bookings b LEFT JOIN users u ON u.id = b.user_id WHERE u.id IS NULL');
      expect(orphans.rows[0].count).toBe('0');
    }
    expect(outcomes.size).toBeGreaterThan(0);
  });
});
