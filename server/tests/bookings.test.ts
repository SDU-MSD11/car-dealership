import request from 'supertest';
import {
  PLATES,
  addCard,
  bearer,
  book,
  carId,
  grantPoints,
  redeem,
  registerUser,
  resetDb,
  setup,
  window,
  zoneId,
  type TestEnv,
} from './helpers';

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

async function quote(token: string, plate: string, pickupAt: string, returnAt: string) {
  return api()
    .post('/api/bookings/quote')
    .set(bearer(token))
    .send({ carId: await carId(env, plate), pickupAt, returnAt });
}

describe('days and prices', () => {
  it('Fri 10:00 to Sun 18:00 is 3 days, priced by the server', async () => {
    const { token } = await registerUser(env);
    env.clock.now = new Date('2030-01-01T09:00:00Z');
    const res = await quote(token, PLATES.yaris, '2030-01-04T10:00:00Z', '2030-01-06T18:00:00Z');
    expect(res.status).toBe(200);
    expect(res.body.quote).toEqual({ days: 3, pricePerDay: 349, subtotal: 1047, reward: null, total: 1047 });
  });

  it.each([
    [1, 1],
    [24, 1],
    [25, 2],
    [48, 2],
    [49, 3],
    [30 * 24, 30],
  ])('%d hours is %d billable days', async (hours, days) => {
    const { token } = await registerUser(env);
    const w = window(env, hours);
    const res = await quote(token, PLATES.fiat, w.pickupAt, w.returnAt);
    expect(res.status).toBe(200);
    expect(res.body.quote.days).toBe(days);
    expect(res.body.quote.total).toBe(days * 299);
  });

  it('rejects bad windows with VALIDATION_ERROR', async () => {
    const { token } = await registerUser(env);
    const now = env.clock.now.getTime();
    const iso = (ms: number) => new Date(now + ms).toISOString();
    const cases = [
      [iso(0), iso(0)], // return not after pickup
      [iso(3600_000), iso(0)],
      [iso(0), iso(31 * 24 * 3600_000)], // more than 30 days
      [iso(-2 * 3600_000), iso(24 * 3600_000)], // pickup too far in the past
    ];
    for (const [pickupAt, returnAt] of cases) {
      const res = await quote(token, PLATES.fiat, pickupAt!, returnAt!);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    const ok = await quote(token, PLATES.fiat, iso(-30 * 60_000), iso(24 * 3600_000));
    expect(ok.status).toBe(200);
    const notIso = await api().post('/api/bookings/quote').set(bearer(token)).send({ carId: await carId(env, PLATES.fiat), pickupAt: 'tomorrow', returnAt: 'later' });
    expect(notIso.status).toBe(400);
  });

  it('ignores client supplied prices', async () => {
    const { token, user } = await registerUser(env);
    const card = await addCard(env, token);
    const res = await api()
      .post('/api/bookings')
      .set(bearer(token))
      .send({
        carId: await carId(env, PLATES.yaris),
        dropoffZoneId: await zoneId(env, 'Zone B'),
        cardId: card.id,
        total: 1,
        ...window(env, 24),
      });
    expect(res.status).toBe(400);
    const none = await env.pool.query('SELECT 1 FROM bookings WHERE user_id = $1', [user.id]);
    expect(none.rowCount).toBe(0);
  });
});

describe('booking', () => {
  it('creates a booking with all contract fields', async () => {
    const { token } = await registerUser(env);
    const res = await book(env, token, PLATES.yaris, 72);
    expect(res.status).toBe(201);
    const b = res.body.booking;
    expect(b).toMatchObject({
      number: expect.stringMatching(/^RK-\d{5}$/),
      status: 'active',
      days: 3,
      pricePerDay: 349,
      subtotal: 1047,
      discount: 0,
      total: 1047,
      extraToPay: 0,
      returnedAt: null,
      vatIncluded: 209.4,
      card: { brand: 'Visa', last4: '4242' },
    });
    expect(b.car.plate).toBe(PLATES.yaris);
    expect(b.pickupZone.name).toBe('Zone B');
    expect(b.dropoffZone.name).toBe('Zone B');
    expect(new Date(b.paidAt).toISOString()).toBe(b.paidAt);

    const current = await api().get('/api/bookings/current').set(bearer(token));
    expect(current.body.booking.id).toBe(b.id);
    const byId = await api().get(`/api/bookings/${b.id}`).set(bearer(token));
    expect(byId.status).toBe(200);
  });

  it('numbers bookings from the sequence starting at 20418', async () => {
    const a = await registerUser(env);
    const first = await book(env, a.token, PLATES.fiat, 24);
    expect(first.body.booking.number).toMatch(/^RK-\d+$/);
    const n1 = Number(first.body.booking.number.slice(3));
    await api().post(`/api/bookings/${first.body.booking.id}/return`).set(bearer(a.token));
    const b = await registerUser(env);
    const second = await book(env, b.token, PLATES.fiat, 24);
    expect(Number(second.body.booking.number.slice(3))).toBe(n1 + 1);
  });

  it('numbering starts at RK-20418 on a fresh database', async () => {
    const fresh = await setup();
    try {
      const { token } = await registerUser(fresh);
      const res = await book(fresh, token, PLATES.fiat, 24);
      expect(res.body.booking.number).toBe('RK-20418');
    } finally {
      await fresh.close();
    }
  });

  it('allows one active booking per user', async () => {
    const { token } = await registerUser(env);
    expect((await book(env, token, PLATES.yaris)).status).toBe(201);
    const second = await book(env, token, PLATES.niro);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('ACTIVE_BOOKING_EXISTS');
  });

  it('refuses an already booked car and hides it from the list', async () => {
    const a = await registerUser(env);
    const b = await registerUser(env);
    expect((await book(env, a.token, PLATES.niro)).status).toBe(201);
    const second = await book(env, b.token, PLATES.niro);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('CAR_UNAVAILABLE');
    const list = await api().get('/api/cars');
    expect(list.body.cars.map((c: { plate: string }) => c.plate)).not.toContain(PLATES.niro);
    const detail = await api().get(`/api/cars/${await carId(env, PLATES.niro)}`);
    expect(detail.status).toBe(200);
    const q = await quote(b.token, PLATES.niro, window(env, 24).pickupAt, window(env, 24).returnAt);
    expect(q.body.error.code).toBe('CAR_UNAVAILABLE');
  });

  it('a card ending 0002 is declined and nothing is persisted', async () => {
    const { token, user } = await registerUser(env);
    await grantPoints(env, user.id, 1000);
    expect((await redeem(env, token, 'discount50')).status).toBe(200);
    const before = await env.pool.query('SELECT (SELECT count(*) FROM bookings) AS b, (SELECT points FROM users WHERE id = $1) AS p', [user.id]);
    const res = await book(env, token, PLATES.yaris, 48, '0002');
    expect(res.status).toBe(402);
    expect(res.body.error.code).toBe('CARD_DECLINED');
    const after = await env.pool.query('SELECT (SELECT count(*) FROM bookings) AS b, (SELECT points FROM users WHERE id = $1) AS p', [user.id]);
    expect(after.rows[0]).toEqual(before.rows[0]);
    const reward = await env.pool.query('SELECT consumed_at FROM user_rewards WHERE user_id = $1', [user.id]);
    expect(reward.rows[0].consumed_at).toBeNull();
    expect((await api().get('/api/bookings/current').set(bearer(token))).body.booking).toBeNull();
    expect((await api().get(`/api/cars/${await carId(env, PLATES.yaris)}`)).status).toBe(200);
    const list = await api().get('/api/cars');
    expect(list.body.cars.map((c: { plate: string }) => c.plate)).toContain(PLATES.yaris);
  });
});

describe('authorisation', () => {
  it('another user can neither read nor return a booking', async () => {
    const owner = await registerUser(env);
    const other = await registerUser(env);
    const created = await book(env, owner.token, PLATES.yaris);
    const id = created.body.booking.id;

    expect((await api().get(`/api/bookings/${id}`).set(bearer(other.token))).status).toBe(404);
    expect((await api().post(`/api/bookings/${id}/return`).set(bearer(other.token))).status).toBe(404);
    expect((await api().get('/api/bookings/current').set(bearer(other.token))).body.booking).toBeNull();
    const still = await api().get(`/api/bookings/${id}`).set(bearer(owner.token));
    expect(still.body.booking.status).toBe('active');
  });

  it('cannot book with somebody elses card or a missing zone', async () => {
    const owner = await registerUser(env);
    const thief = await registerUser(env);
    const card = await addCard(env, owner.token);
    const base = { carId: await carId(env, PLATES.yaris), dropoffZoneId: await zoneId(env, 'Zone B'), ...window(env, 24) };
    const stolen = await api().post('/api/bookings').set(bearer(thief.token)).send({ ...base, cardId: card.id });
    expect(stolen.status).toBe(404);
    const noZone = await api()
      .post('/api/bookings')
      .set(bearer(owner.token))
      .send({ ...base, cardId: card.id, dropoffZoneId: '00000000-0000-4000-8000-000000000000' });
    expect(noZone.status).toBe(404);
    const noAuth = await api().post('/api/bookings').send({ ...base, cardId: card.id });
    expect(noAuth.status).toBe(401);
  });

  it('cards are private: cannot list, default or delete another users card', async () => {
    const owner = await registerUser(env);
    const other = await registerUser(env);
    const card = await addCard(env, owner.token);
    expect((await api().get('/api/me/cards').set(bearer(other.token))).body.cards).toEqual([]);
    expect((await api().patch(`/api/me/cards/${card.id}`).set(bearer(other.token)).send({ isDefault: true })).status).toBe(404);
    expect((await api().delete(`/api/me/cards/${card.id}`).set(bearer(other.token))).status).toBe(404);
    expect((await api().get('/api/me/cards').set(bearer(owner.token))).body.cards).toHaveLength(1);
  });

  it('never accepts full card numbers or cvc', async () => {
    const { token } = await registerUser(env);
    const res = await api()
      .post('/api/me/cards')
      .set(bearer(token))
      .send({ brand: 'Visa', last4: '4242', expMonth: 12, expYear: 2040, number: '4242424242424242', cvc: '123' });
    expect(res.status).toBe(400);
    const long = await api().post('/api/me/cards').set(bearer(token)).send({ brand: 'Visa', last4: '4242424242424242', expMonth: 12, expYear: 2040 });
    expect(long.status).toBe(400);
    const expired = await api().post('/api/me/cards').set(bearer(token)).send({ brand: 'Visa', last4: '4242', expMonth: 1, expYear: 2020 });
    expect(expired.status).toBe(400);
  });

  it('keeps one default card, promoting another when it is deleted', async () => {
    const { token } = await registerUser(env);
    const a = await addCard(env, token, '1111');
    const b = await addCard(env, token, '2222');
    let cards = (await api().get('/api/me/cards').set(bearer(token))).body.cards;
    expect(cards.filter((c: { isDefault: boolean }) => c.isDefault).map((c: { id: string }) => c.id)).toEqual([b.id]);
    await api().patch(`/api/me/cards/${a.id}`).set(bearer(token)).send({ isDefault: true });
    cards = (await api().get('/api/me/cards').set(bearer(token))).body.cards;
    expect(cards.filter((c: { isDefault: boolean }) => c.isDefault).map((c: { id: string }) => c.id)).toEqual([a.id]);
    expect((await api().delete(`/api/me/cards/${a.id}`).set(bearer(token))).status).toBe(204);
    cards = (await api().get('/api/me/cards').set(bearer(token))).body.cards;
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ id: b.id, isDefault: true });
  });

  it('refuses account deletion while a booking is active', async () => {
    const { token } = await registerUser(env);
    await book(env, token, PLATES.fiat);
    const res = await api().delete('/api/me').set(bearer(token)).send({ password: 'correct-horse-9' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ACTIVE_BOOKING_EXISTS');
  });
});

describe('rewards in pricing', () => {
  async function userWithPoints(points = 5000) {
    const u = await registerUser(env);
    await grantPoints(env, u.user.id, points);
    return u;
  }

  it('lists rewards and available ones', async () => {
    const { token } = await userWithPoints(1250);
    const res = await api().get('/api/rewards').set(bearer(token));
    expect(res.body.points).toBe(1250);
    expect(res.body.rewards.map((r: { kind: string }) => r.kind).sort()).toEqual(['biggerCar', 'discount50', 'freeDay']);
    // Prices shown on the Rewards screen in the Hi-fi design.
    expect(Object.fromEntries(res.body.rewards.map((r: { kind: string; cost: number }) => [r.kind, r.cost]))).toEqual({
      discount50: 300,
      biggerCar: 600,
      freeDay: 1000,
    });
    expect(res.body.rewards[0]).toEqual({
      id: expect.any(String),
      kind: expect.any(String),
      title: expect.any(String),
      subtitle: expect.any(String),
      cost: expect.any(Number),
      illustration: expect.stringMatching(/^(tag|white|dark)$/),
    });
    expect(res.body.available).toEqual([]);
  });

  it('discount50 takes 50 kr off any car and is consumed once', async () => {
    const { token } = await userWithPoints();
    const redeemed = await redeem(env, token, 'discount50');
    expect(redeemed.body.available).toEqual([{ id: expect.any(String), kind: 'discount50', title: expect.any(String) }]);
    const w = window(env, 48);
    const q = await quote(token, PLATES.yaris, w.pickupAt, w.returnAt);
    expect(q.body.quote).toMatchObject({ subtotal: 698, total: 648, reward: { kind: 'discount50', discount: 50 } });
    const booked = await book(env, token, PLATES.yaris, 48);
    expect(booked.body.booking).toMatchObject({ subtotal: 698, discount: 50, total: 648 });
    expect((await api().get('/api/rewards').set(bearer(token))).body.available).toEqual([]);
  });

  it('biggerCar caps large cars at 349 per day and ignores smaller ones', async () => {
    const { token } = await userWithPoints();
    await redeem(env, token, 'biggerCar');
    const w = window(env, 48);
    const small = await quote(token, PLATES.fiat, w.pickupAt, w.returnAt);
    expect(small.body.quote.reward).toBeNull();
    expect(small.body.quote.total).toBe(598);
    const large = await quote(token, PLATES.niro, w.pickupAt, w.returnAt);
    expect(large.body.quote).toMatchObject({ subtotal: 998, total: 698, reward: { kind: 'biggerCar', discount: 300 } });
    const booked = await book(env, token, PLATES.niro, 48);
    expect(booked.body.booking).toMatchObject({ discount: 300, total: 698 });
  });

  it('freeDay makes one day free on a small car only', async () => {
    const { token } = await userWithPoints();
    await redeem(env, token, 'freeDay');
    const w = window(env, 72);
    const large = await quote(token, PLATES.niro, w.pickupAt, w.returnAt);
    expect(large.body.quote.reward).toBeNull();
    const small = await quote(token, PLATES.fiat, w.pickupAt, w.returnAt);
    expect(small.body.quote).toMatchObject({ subtotal: 897, total: 598, reward: { kind: 'freeDay', discount: 299 } });
  });

  it('applies the oldest applicable reward first and keeps the others', async () => {
    const { token } = await userWithPoints();
    await redeem(env, token, 'freeDay'); // oldest, not applicable to a large car
    await redeem(env, token, 'discount50');
    await redeem(env, token, 'biggerCar');
    const booked = await book(env, token, PLATES.niro, 24);
    expect(booked.body.booking.discount).toBe(50);
    const left = (await api().get('/api/rewards').set(bearer(token))).body.available.map((a: { kind: string }) => a.kind);
    expect(left).toEqual(['freeDay', 'biggerCar']);
  });

  it('redeeming deducts points and refuses when there are too few', async () => {
    const { token, user } = await userWithPoints(300);
    const ok = await redeem(env, token, 'discount50');
    expect(ok.body.points).toBe(0);
    const poor = await redeem(env, token, 'discount50');
    expect(poor.status).toBe(409);
    expect(poor.body.error.code).toBe('NOT_ENOUGH_POINTS');
    const row = await env.pool.query('SELECT points FROM users WHERE id = $1', [user.id]);
    expect(row.rows[0].points).toBe(0);
  });
});

describe('return', () => {
  it('returns the car, awards floor(total/10) points and moves the car to the drop-off zone', async () => {
    const { token, user } = await registerUser(env);
    const created = await book(env, token, PLATES.yaris, 72);
    const id = created.body.booking.id;
    env.clock.now = new Date(env.clock.now.getTime() + 72 * 3600_000); // used the whole 3 days
    const res = await api().post(`/api/bookings/${id}/return`).set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({ status: 'returned', extraToPay: 0, returnedAt: env.clock.now.toISOString() });
    expect((await api().get('/api/me').set(bearer(token))).body.user.points).toBe(104); // floor(1047 / 10)
    expect((await api().get('/api/bookings/current').set(bearer(token))).body.booking).toBeNull();

    const car = await env.pool.query('SELECT c.latitude, c.longitude, z.latitude AS zl, z.longitude AS zg, z.name FROM cars c JOIN zones z ON z.id = c.zone_id WHERE c.plate = $1', [PLATES.yaris]);
    expect(car.rows[0].name).toBe('Zone B');
    expect(car.rows[0].latitude).toBeCloseTo(car.rows[0].zl, 8);
    expect(car.rows[0].longitude).toBeCloseTo(car.rows[0].zg, 8);
    expect(user.id).toBeTruthy();
    // and it can be rented again
    const again = await registerUser(env);
    expect((await book(env, again.token, PLATES.yaris)).status).toBe(201);
  });

  it('moves the car to a different drop-off zone', async () => {
    const { token } = await registerUser(env);
    const card = await addCard(env, token);
    const created = await api().post('/api/bookings').set(bearer(token)).send({
      carId: await carId(env, PLATES.fiat),
      dropoffZoneId: await zoneId(env, 'Zone E'),
      cardId: card.id,
      ...window(env, 24),
    });
    expect(created.status).toBe(201);
    await api().post(`/api/bookings/${created.body.booking.id}/return`).set(bearer(token));
    const car = await api().get(`/api/cars/${await carId(env, PLATES.fiat)}`);
    expect(car.body.car.zone.name).toBe('Zone E');
    expect(car.body.car.latitude).toBeCloseTo(car.body.car.zone.latitude, 8);
  });

  it('charges started late days at the daily price', async () => {
    const { token } = await registerUser(env);
    const created = await book(env, token, PLATES.yaris, 24);
    env.clock.now = new Date(env.clock.now.getTime() + 24 * 3600_000 + 25 * 3600_000); // 25h late
    const res = await api().post(`/api/bookings/${created.body.booking.id}/return`).set(bearer(token));
    expect(res.body.booking.extraToPay).toBe(2 * 349);
    expect(res.body.booking.total).toBe(349);
  });

  it('a second return changes nothing and awards no points twice', async () => {
    const { token } = await registerUser(env);
    const created = await book(env, token, PLATES.yaris, 24);
    const id = created.body.booking.id;
    env.clock.now = new Date(env.clock.now.getTime() + 24 * 3600_000); // used the whole day, so points are awarded
    const first = await api().post(`/api/bookings/${id}/return`).set(bearer(token));
    const pointsAfterFirst = (await api().get('/api/me').set(bearer(token))).body.user.points;
    expect(pointsAfterFirst).toBe(34); // floor(349 / 10): the check below is meaningful
    env.clock.now = new Date(env.clock.now.getTime() + 10 * 24 * 3600_000);
    const second = await api().post(`/api/bookings/${id}/return`).set(bearer(token));
    expect(second.status).toBe(200);
    expect(second.body.booking).toEqual(first.body.booking);
    expect((await api().get('/api/me').set(bearer(token))).body.user.points).toBe(pointsAfterFirst);
  });

  it('lets the user book again after returning', async () => {
    const { token } = await registerUser(env);
    const first = await book(env, token, PLATES.yaris, 24);
    await api().post(`/api/bookings/${first.body.booking.id}/return`).set(bearer(token));
    const next = await book(env, token, PLATES.niro, 24);
    expect(next.status).toBe(201);
  });
});
