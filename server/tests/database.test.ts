import { runSeed, DEMO_EMAIL } from '../src/db/seed';
import { runMigrations } from '../src/db/migrate';
import { verifyPassword } from '../src/lib/crypto';
import { carId, resetDb, setup, zoneId, type TestEnv } from './helpers';
import request from 'supertest';

let env: TestEnv;
beforeAll(async () => {
  env = await setup();
});
afterAll(async () => {
  await env.close();
});
beforeEach(async () => {
  await resetDb(env.pool);
});

async function insertUser(email: string, points = 0): Promise<string> {
  const { rows } = await env.pool.query<{ id: string }>(
    "INSERT INTO users (name, email, password_hash, points) VALUES ('T', $1, 'x', $2) RETURNING id",
    [email, points],
  );
  return rows[0]!.id;
}

async function insertBooking(userId: string, plate: string, pickup: string, ret: string, status = 'active') {
  const zone = await zoneId(env, 'Zone B');
  return env.pool.query(
    `INSERT INTO bookings (user_id, car_id, pickup_zone_id, dropoff_zone_id, pickup_at, return_at, days, price_per_day,
                           subtotal, total, card_brand, card_last4, paid_at, status, returned_at)
     VALUES ($1,$2,$3,$3,$4,$5,1,100,100,100,'Visa','4242',now(),$6, CASE WHEN $6 = 'returned' THEN now() END)`,
    [userId, await carId(env, plate), zone, pickup, ret, status],
  );
}

describe('database constraints', () => {
  it('points can never be negative', async () => {
    const id = await insertUser('a@example.com', 10);
    await expect(env.pool.query('UPDATE users SET points = points - 11 WHERE id = $1', [id])).rejects.toMatchObject({ code: '23514' });
  });

  it('emails are unique case-insensitively', async () => {
    await insertUser('Same@Example.com');
    await expect(insertUser('same@example.COM')).rejects.toMatchObject({ code: '23505' });
  });

  it('a car cannot have overlapping active bookings (exclusion constraint)', async () => {
    const a = await insertUser('a@example.com');
    const b = await insertUser('b@example.com');
    await insertBooking(a, 'DK 42 817', '2030-02-01T10:00Z', '2030-02-03T10:00Z');
    await expect(insertBooking(b, 'DK 42 817', '2030-02-02T10:00Z', '2030-02-04T10:00Z')).rejects.toMatchObject({ code: '23P01' });
    // adjacent and returned bookings do not conflict
    await insertBooking(b, 'DK 42 817', '2030-02-03T10:00Z', '2030-02-05T10:00Z');
  });

  it('returned bookings do not block the car', async () => {
    const a = await insertUser('a@example.com');
    const b = await insertUser('b@example.com');
    await insertBooking(a, 'DK 42 817', '2030-02-01T10:00Z', '2030-02-03T10:00Z', 'returned');
    await insertBooking(b, 'DK 42 817', '2030-02-02T10:00Z', '2030-02-04T10:00Z');
  });

  it('a user can have only one active booking (partial unique index)', async () => {
    const a = await insertUser('a@example.com');
    await insertBooking(a, 'DK 42 817', '2030-02-01T10:00Z', '2030-02-02T10:00Z');
    await expect(insertBooking(a, 'DK 91 305', '2030-03-01T10:00Z', '2030-03-02T10:00Z')).rejects.toMatchObject({ code: '23505' });
  });

  it('enforces foreign keys, ranges and sane totals', async () => {
    const a = await insertUser('a@example.com');
    await expect(insertBooking(a, 'DK 42 817', '2030-02-02T10:00Z', '2030-02-01T10:00Z')).rejects.toMatchObject({ code: '23514' });
    await expect(env.pool.query("INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (gen_random_uuid(), 'h', now())")).rejects.toMatchObject({ code: '23503' });
    await expect(env.pool.query("INSERT INTO payment_cards (user_id, brand, last4, exp_month, exp_year) VALUES ($1,'Visa','42424242',1,2030)", [a])).rejects.toMatchObject({ code: '23514' });
  });

  it('allows at most one default card per user', async () => {
    const a = await insertUser('a@example.com');
    await env.pool.query("INSERT INTO payment_cards (user_id, brand, last4, exp_month, exp_year, is_default) VALUES ($1,'Visa','1111',1,2030,true)", [a]);
    await expect(
      env.pool.query("INSERT INTO payment_cards (user_id, brand, last4, exp_month, exp_year, is_default) VALUES ($1,'Visa','2222',1,2030,true)", [a]),
    ).rejects.toMatchObject({ code: '23505' });
  });
});

describe('migrations and seed', () => {
  it('migrations are recorded and re-running applies nothing', async () => {
    expect(await runMigrations(env.pool)).toEqual([]);
    const { rows } = await env.pool.query('SELECT name FROM schema_migrations');
    expect(rows.map((r) => r.name)).toContain('001_init.sql');
  });

  it('seed is idempotent and creates Freja exactly as specified', async () => {
    const opts = { nodeEnv: 'development', demoPassword: 'Demo-test-pass-1' };
    expect((await runSeed(env.pool, opts)).demoUser).toBe('created');
    expect((await runSeed(env.pool, opts)).demoUser).toBe('exists');
    const counts = await env.pool.query('SELECT (SELECT count(*) FROM zones) z, (SELECT count(*) FROM cars) c, (SELECT count(*) FROM rewards) r, (SELECT count(*) FROM users) u, (SELECT count(*) FROM payment_cards) pc');
    expect(counts.rows[0]).toEqual({ z: '5', c: '8', r: '3', u: '1', pc: '2' });

    const user = await env.pool.query('SELECT * FROM users WHERE lower(email) = $1', [DEMO_EMAIL]);
    expect(user.rows[0]).toMatchObject({ name: 'Freja Holm', phone: '+45 00 00 00 00', licence_valid_until: 2031, points: 1250 });
    expect(await verifyPassword('Demo-test-pass-1', user.rows[0].password_hash)).toBe(true);

    const login = await request(env.app).post('/api/auth/login').send({ email: DEMO_EMAIL, password: 'Demo-test-pass-1' });
    expect(login.status).toBe(200);
    const cards = await request(env.app).get('/api/me/cards').set('Authorization', `Bearer ${login.body.token}`);
    expect(cards.body.cards.map((c: { last4: string; isDefault: boolean; brand: string }) => [c.brand, c.last4, c.isDefault])).toEqual([
      ['Visa', '4821', true],
      ['Visa', '0002', false],
    ]);
    const current = await request(env.app).get('/api/bookings/current').set('Authorization', `Bearer ${login.body.token}`);
    expect(current.body.booking).toBeNull();
  });

  it('refuses to create the demo user in production or without a password', async () => {
    expect((await runSeed(env.pool, { nodeEnv: 'production', demoPassword: 'Demo-test-pass-1' })).demoUser).toBe('skipped');
    expect((await runSeed(env.pool, { nodeEnv: 'development', demoPassword: undefined })).demoUser).toBe('skipped');
    expect((await env.pool.query('SELECT count(*) FROM users')).rows[0].count).toBe('0');
  });
});
