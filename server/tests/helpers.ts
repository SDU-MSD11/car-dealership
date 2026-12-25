import type { Express } from 'express';
import type { Pool } from 'pg';
import request from 'supertest';
import { createApp } from '../src/app';
import { loadConfig, type Config } from '../src/config';
import { createPool } from '../src/db/pool';
import { seedReference } from '../src/db/seed';

export const PASSWORD = 'correct-horse-9';

export interface TestEnv {
  app: Express;
  pool: Pool;
  config: Config;
  clock: { now: Date };
  close: () => Promise<void>;
}

export async function resetDb(pool: Pool): Promise<void> {
  await pool.query('TRUNCATE users, zones, rewards, cars RESTART IDENTITY CASCADE');
  await pool.query('ALTER SEQUENCE booking_number_seq RESTART WITH 20418');
  await seedReference(pool);
}

/** A fresh app on a clean, seeded test database with a movable clock. */
export async function setup(overrides: Record<string, string> = {}, reset = true): Promise<TestEnv> {
  const config = loadConfig({ ...process.env, ...overrides });
  const pool = createPool(config.databaseUrl, 10);
  if (reset) await resetDb(pool);
  const clock = { now: new Date('2030-01-01T09:00:00.000Z') };
  const app = createApp({ pool, config, now: () => clock.now });
  return { app, pool, config, clock, close: () => pool.end() };
}

let counter = 0;
export async function registerUser(env: TestEnv, name = 'Test User') {
  counter += 1;
  const email = `user${counter}-${Date.now()}@example.com`;
  const res = await request(env.app).post('/api/auth/register').send({ name, email, password: PASSWORD });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token as string, user: res.body.user as { id: string; email: string }, email };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export async function addCard(env: TestEnv, token: string, last4 = '4242') {
  const res = await request(env.app)
    .post('/api/me/cards')
    .set(bearer(token))
    .send({ brand: 'Visa', last4, expMonth: 12, expYear: 2040 });
  if (res.status !== 201) throw new Error(`addCard failed: ${res.status}`);
  return res.body.card as { id: string };
}

export async function carId(env: TestEnv, plate: string): Promise<string> {
  const { rows } = await env.pool.query<{ id: string }>('SELECT id FROM cars WHERE plate = $1', [plate]);
  return rows[0]!.id;
}

export async function zoneId(env: TestEnv, name: string): Promise<string> {
  const { rows } = await env.pool.query<{ id: string }>('SELECT id FROM zones WHERE name = $1', [name]);
  return rows[0]!.id;
}

export const PLATES = { yaris: 'DK 42 817', niro: 'DK 91 305', fiat: 'DK 18 664' };

/** Pickup now, return `hours` later. */
export function window(env: TestEnv, hours: number) {
  const pickup = env.clock.now;
  return { pickupAt: pickup.toISOString(), returnAt: new Date(pickup.getTime() + hours * 3600_000).toISOString() };
}

export async function book(env: TestEnv, token: string, plate: string, hours = 72, last4 = '4242') {
  const card = await addCard(env, token, last4);
  const body = {
    carId: await carId(env, plate),
    dropoffZoneId: await zoneId(env, 'Zone B'),
    cardId: card.id,
    ...window(env, hours),
  };
  return request(env.app).post('/api/bookings').set(bearer(token)).send(body);
}

export async function grantPoints(env: TestEnv, userId: string, points: number) {
  await env.pool.query('UPDATE users SET points = $2 WHERE id = $1', [userId, points]);
}

export async function redeem(env: TestEnv, token: string, kind: 'discount50' | 'biggerCar' | 'freeDay') {
  const { rows } = await env.pool.query<{ id: string }>('SELECT id FROM rewards WHERE kind = $1', [kind]);
  return request(env.app).post(`/api/rewards/${rows[0]!.id}/redeem`).set(bearer(token));
}
