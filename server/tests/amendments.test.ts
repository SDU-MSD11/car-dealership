import type { Response } from 'express';
import request from 'supertest';
import { errorHandler } from '../src/http/errorHandler';
import { pointsForReturn, usedDays } from '../src/services/pricing';
import { PASSWORD, PLATES, addCard, bearer, book, carId, registerUser, resetDb, setup, window, zoneId, type TestEnv } from './helpers';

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
const HOUR = 3600_000;
const DAY = 24 * HOUR;

describe('A1: changing the email needs the current password', () => {
  it('requires currentPassword (400 on the field), rejects a wrong one (401 INVALID_CREDENTIALS)', async () => {
    const { token, email } = await registerUser(env);
    const missing = await api().patch('/api/me').set(bearer(token)).send({ email: 'new-a1@example.com' });
    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('VALIDATION_ERROR');
    expect(missing.body.error.fields.currentPassword).toBeDefined();

    const wrong = await api().patch('/api/me').set(bearer(token)).send({ email: 'new-a1@example.com', currentPassword: 'wrong-password' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect((await api().get('/api/me').set(bearer(token))).body.user.email).toBe(email); // unchanged, session intact
  });

  it('changes the email with the right password and revokes the OTHER sessions only', async () => {
    const { token, email } = await registerUser(env);
    const other = await api().post('/api/auth/login').send({ email, password: PASSWORD });
    const ok = await api().patch('/api/me').set(bearer(token)).send({ email: 'New-A1@Example.com', currentPassword: PASSWORD });
    expect(ok.status).toBe(200);
    expect(ok.body.user.email).toBe('new-a1@example.com');
    expect((await api().get('/api/me').set(bearer(token))).status).toBe(200);
    expect((await api().get('/api/me').set(bearer(other.body.token))).status).toBe(401);
    expect((await api().post('/api/auth/login').send({ email: 'new-a1@example.com', password: PASSWORD })).status).toBe(200);
  });

  it('needs no password for other fields, or for the same address in another case', async () => {
    const { token, email } = await registerUser(env);
    const other = await api().post('/api/auth/login').send({ email, password: PASSWORD });
    expect((await api().patch('/api/me').set(bearer(token)).send({ name: 'Renamed', phone: '+45 1' })).status).toBe(200);
    expect((await api().patch('/api/me').set(bearer(token)).send({ email: email.toUpperCase() })).status).toBe(200);
    expect((await api().get('/api/me').set(bearer(other.body.token))).status).toBe(200); // nothing was revoked
  });
});

describe('A2: pickup at most 90 days ahead', () => {
  it('rejects 91 days on quote and create, accepts 89', async () => {
    const { token } = await registerUser(env);
    const card = await addCard(env, token);
    const car = await carId(env, PLATES.yaris);
    const at = (days: number) => ({
      pickupAt: new Date(env.clock.now.getTime() + days * DAY).toISOString(),
      returnAt: new Date(env.clock.now.getTime() + days * DAY + DAY).toISOString(),
    });
    const far = await api().post('/api/bookings/quote').set(bearer(token)).send({ carId: car, ...at(91) });
    expect(far.status).toBe(400);
    expect(far.body.error.fields.pickupAt).toBeDefined();
    const created = await api()
      .post('/api/bookings')
      .set(bearer(token))
      .send({ carId: car, dropoffZoneId: await zoneId(env, 'Zone B'), cardId: card.id, ...at(91) });
    expect(created.status).toBe(400);
    expect(created.body.error.fields.pickupAt).toBeDefined();
    expect((await api().post('/api/bookings/quote').set(bearer(token)).send({ carId: car, ...at(89) })).status).toBe(200);
  });
});

describe('A3: points follow actual use', () => {
  it('pure rules', () => {
    const pickup = new Date('2030-01-01T09:00:00Z');
    expect(usedDays(pickup, pickup, 3)).toBe(0);
    expect(usedDays(pickup, new Date(pickup.getTime() - HOUR), 3)).toBe(0);
    expect(usedDays(pickup, new Date(pickup.getTime() + 1), 3)).toBe(1);
    expect(usedDays(pickup, new Date(pickup.getTime() + 10 * DAY), 3)).toBe(3);
    expect(pointsForReturn(1047, 3, 3)).toBe(104);
    expect(pointsForReturn(1047, 1, 3)).toBe(34);
    expect(pointsForReturn(1047, 0, 3)).toBe(0);
  });

  async function returnAfter(hoursAfterPickup: number, bookHours = 72) {
    const { token } = await registerUser(env);
    const created = await book(env, token, PLATES.yaris, bookHours);
    expect(created.status).toBe(201);
    env.clock.now = new Date(env.clock.now.getTime() + hoursAfterPickup * HOUR);
    const res = await api().post(`/api/bookings/${created.body.booking.id}/return`).set(bearer(token));
    expect(res.status).toBe(200);
    return (await api().get('/api/me').set(bearer(token))).body.user.points as number;
  }

  it('an instant return earns nothing, one used day a third, the full rental the full amount', async () => {
    expect(await returnAfter(0)).toBe(0);
    expect(await returnAfter(24)).toBe(34); // floor(1047 * 1 / 3 / 10)
    expect(await returnAfter(72)).toBe(104);
    expect(await returnAfter(200)).toBe(104); // late use never earns more than the booking
  });

  it('returning before the pickup time earns nothing', async () => {
    const { token } = await registerUser(env);
    const card = await addCard(env, token);
    const created = await api()
      .post('/api/bookings')
      .set(bearer(token))
      .send({
        carId: await carId(env, PLATES.yaris),
        dropoffZoneId: await zoneId(env, 'Zone B'),
        cardId: card.id,
        pickupAt: new Date(env.clock.now.getTime() + 2 * DAY).toISOString(),
        returnAt: new Date(env.clock.now.getTime() + 5 * DAY).toISOString(),
      });
    expect(created.status).toBe(201);
    await api().post(`/api/bookings/${created.body.booking.id}/return`).set(bearer(token));
    expect((await api().get('/api/me').set(bearer(token))).body.user.points).toBe(0);
  });
});

describe('A4: expired cards cannot pay', () => {
  it('a card valid through this month works, the same card next month is a 400 on cardId and persists nothing', async () => {
    env.clock.now = new Date('2030-01-20T09:00:00.000Z'); // sessions last 30 days, so Feb 2 is still signed in
    const { token, user } = await registerUser(env);
    const { rows } = await env.pool.query<{ id: string }>(
      "INSERT INTO payment_cards (user_id, brand, last4, exp_month, exp_year, is_default) VALUES ($1, 'Visa', '4242', 1, 2030, true) RETURNING id",
      [user.id],
    );
    const body = { carId: await carId(env, PLATES.yaris), dropoffZoneId: await zoneId(env, 'Zone B'), cardId: rows[0]!.id };

    env.clock.now = new Date('2030-02-02T09:00:00.000Z');
    const expired = await api().post('/api/bookings').set(bearer(token)).send({ ...body, ...window(env, 24) });
    expect(expired.status).toBe(400);
    expect(expired.body.error.code).toBe('VALIDATION_ERROR');
    expect(expired.body.error.fields.cardId).toBeDefined();
    expect((await env.pool.query('SELECT count(*) FROM bookings')).rows[0].count).toBe('0');

    env.clock.now = new Date('2030-01-31T22:00:00.000Z'); // still January: valid through the end of the month
    expect((await api().post('/api/bookings').set(bearer(token)).send({ ...body, ...window(env, 24) })).status).toBe(201);
  });
});

describe('A6: client errors are 4xx, never 500', () => {
  it('an undecodable path is 400 VALIDATION_ERROR', async () => {
    for (const path of ['/api/cars/%E0%A4%A', '/api/cars/%']) {
      const res = await api().get(path);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body)).not.toContain('%E0');
    }
  });

  function run(err: unknown) {
    const out: { status?: number; body?: unknown } = {};
    const res = {
      headersSent: false,
      status(s: number) {
        out.status = s;
        return this;
      },
      json(b: unknown) {
        out.body = b;
        return this;
      },
    } as unknown as Response;
    errorHandler(err, {} as never, res, () => undefined);
    return out;
  }

  it('maps status and statusCode 4xx, keeps real faults as 500', () => {
    expect(run(Object.assign(new Error('x'), { status: 400 }))).toEqual({ status: 400, body: { error: { code: 'VALIDATION_ERROR', message: 'Invalid request' } } });
    expect(run(Object.assign(new Error('x'), { statusCode: 404 })).status).toBe(404);
    expect(run(Object.assign(new Error('x'), { status: 401 }))).toMatchObject({ status: 401, body: { error: { code: 'UNAUTHORIZED' } } });
    expect(run(Object.assign(new Error('x'), { statusCode: 429 }))).toMatchObject({ status: 429, body: { error: { code: 'RATE_LIMITED' } } });
    expect(run(Object.assign(new Error('secret detail'), { status: 415 }))).toEqual({ status: 415, body: { error: { code: 'VALIDATION_ERROR', message: 'Invalid request' } } });
    for (const err of [new Error('boom'), Object.assign(new Error('x'), { status: 500 }), Object.assign(new Error('x'), { status: 302 }), Object.assign(new Error('x'), { status: 'oops' })]) {
      const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      expect(run(err)).toEqual({ status: 500, body: { error: { code: 'INTERNAL', message: 'Something went wrong' } } });
      spy.mockRestore();
    }
  });
});
