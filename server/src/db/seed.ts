import type { Pool } from 'pg';
import { loadConfig, loadEnvFile } from '../config';
import { hashPassword } from '../lib/crypto';
import { DEFAULT_ORIGIN, offsetFrom } from '../lib/geo';
import { createPool, withTransaction } from './pool';

const ZONES = [
  { name: 'Zone A', place: 'Radhuspladsen', latitude: 55.6761, longitude: 12.5683 },
  { name: 'Zone B', place: 'Israels Plads', latitude: 55.6831, longitude: 12.5716 },
  { name: 'Zone C', place: 'Kongens Nytorv', latitude: 55.6803, longitude: 12.5857 },
  { name: 'Zone D', place: 'Christianshavn Torv', latitude: 55.6727, longitude: 12.594 },
  { name: 'Zone E', place: 'Superkilen, Norrebro', latitude: 55.6993, longitude: 12.5436 },
];

/**
 * Cars are placed by an offset in metres (north, east) from Israels Plads so the walking time from
 * the default origin is exact: 240 m = 3 min, 480 m = 6 min, 640 m = 8 min (80 m per minute).
 */
const CARS = [
  { maker: 'Toyota', model: 'Yaris', plate: 'DK 42 817', price: 349, seats: 5, fuel: 'petrol', tr: 'Manual', bags: 2, size: 'medium', ill: 'blue', zone: 'Zone B', at: [240, 0], desc: 'Easy to park and cheap to run. A comfortable city car for five.' },
  { maker: 'Kia', model: 'Niro', plate: 'DK 91 305', price: 499, seats: 5, fuel: 'electric', tr: 'Automatic', bags: 3, size: 'large', ill: 'white', zone: 'Zone A', at: [-300, -375], desc: 'Quiet electric crossover with room for the whole family and their bags.' },
  { maker: 'Fiat', model: '500', plate: 'DK 18 664', price: 299, seats: 4, fuel: 'petrol', tr: 'Manual', bags: 1, size: 'small', ill: 'dark', zone: 'Zone C', at: [0, 640], desc: 'Small, stylish and perfect for short trips around the city.' },
  { maker: 'Volkswagen', model: 'ID.3', plate: 'DK 55 120', price: 449, seats: 5, fuel: 'electric', tr: 'Automatic', bags: 2, size: 'medium', ill: 'white', zone: 'Zone A', at: [-500, -750], desc: 'Practical electric hatchback with a smooth, quiet ride.' },
  { maker: 'Peugeot', model: '208', plate: 'DK 73 492', price: 329, seats: 5, fuel: 'petrol', tr: 'Manual', bags: 1, size: 'small', ill: 'blue', zone: 'Zone C', at: [900, 940], desc: 'Nimble supermini that is fun to drive and easy on fuel.' },
  { maker: 'Skoda', model: 'Octavia Combi', plate: 'DK 27 058', price: 429, seats: 5, fuel: 'diesel', tr: 'Manual', bags: 4, size: 'large', ill: 'dark', zone: 'Zone E', at: [1500, -1000], desc: 'Huge boot and long range. The sensible choice for longer trips.' },
  { maker: 'Hyundai', model: 'Ioniq', plate: 'DK 64 733', price: 479, seats: 5, fuel: 'hybrid', tr: 'Automatic', bags: 2, size: 'medium', ill: 'white', zone: 'Zone D', at: [-1700, 1700], desc: 'Efficient hybrid that sips fuel in town and on the motorway.' },
  { maker: 'Renault', model: 'Zoe', plate: 'DK 30 281', price: 379, seats: 4, fuel: 'electric', tr: 'Automatic', bags: 1, size: 'small', ill: 'dark', zone: 'Zone D', at: [-2200, 2300], desc: 'Compact electric city car with an easy, relaxed drive.' },
] as const;

const REWARDS = [
  { kind: 'discount50', title: '50 kr off', subtitle: 'Your next booking', cost: 300, ill: 'tag' },
  { kind: 'biggerCar', title: 'Bigger car', subtitle: 'Same price, one booking', cost: 600, ill: 'white' },
  { kind: 'freeDay', title: 'Free day', subtitle: 'In a small car', cost: 1000, ill: 'dark' },
] as const;

export const DEMO_EMAIL = 'freja@example.com';

/** Zones, cars and rewards. Safe to run repeatedly: zones and cars are left untouched, reward copy and prices are refreshed. */
export async function seedReference(pool: Pool): Promise<void> {
  await withTransaction(pool, async (db) => {
    for (const z of ZONES) {
      await db.query(
        'INSERT INTO zones (name, place, latitude, longitude) VALUES ($1,$2,$3,$4) ON CONFLICT (name) DO NOTHING',
        [z.name, z.place, z.latitude, z.longitude],
      );
    }
    for (const c of CARS) {
      const p = offsetFrom(DEFAULT_ORIGIN, c.at[0], c.at[1]);
      await db.query(
        `INSERT INTO cars (maker, model, plate, price_per_day, seats, fuel, transmission, large_bags, size,
                           illustration, description, latitude, longitude, zone_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,(SELECT id FROM zones WHERE name = $14))
         ON CONFLICT (plate) DO NOTHING`,
        [c.maker, c.model, c.plate, c.price, c.seats, c.fuel, c.tr, c.bags, c.size, c.ill, c.desc, p.lat, p.lng, c.zone],
      );
    }
    for (const r of REWARDS) {
      await db.query(
        `INSERT INTO rewards (kind, title, subtitle, cost, illustration) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (kind) DO UPDATE SET title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,
                                          cost = EXCLUDED.cost, illustration = EXCLUDED.illustration`,
        [r.kind, r.title, r.subtitle, r.cost, r.ill],
      );
    }
  });
}

/** Creates Freja only if she does not exist yet. Returns whether she was created. */
export async function seedDemoUser(pool: Pool, password: string): Promise<boolean> {
  const passwordHash = await hashPassword(password);
  return withTransaction(pool, async (db) => {
    const res = await db.query<{ id: string }>(
      `INSERT INTO users (name, email, password_hash, phone, licence_valid_until, points)
       VALUES ('Freja Holm', $1, $2, '+45 00 00 00 00', 2031, 1250)
       ON CONFLICT (lower(email)) DO NOTHING RETURNING id`,
      [DEMO_EMAIL, passwordHash],
    );
    const id = res.rows[0]?.id;
    if (!id) return false;
    await db.query('INSERT INTO user_settings (user_id) VALUES ($1)', [id]);
    await db.query(
      `INSERT INTO payment_cards (user_id, brand, last4, exp_month, exp_year, is_default, created_at) VALUES
         ($1, 'Visa', '4821', 12, 2030, true, now() - interval '1 minute'),
         ($1, 'Visa', '0002', 12, 2030, false, now() - interval '2 minutes')`,
      [id],
    );
    return true;
  });
}

/** Seeds reference data, plus the demo user only when NODE_ENV is development (or test). Returns what was done. */
export async function runSeed(
  pool: Pool,
  opts: { nodeEnv: string | undefined; demoPassword: string | undefined },
): Promise<{ demoUser: 'created' | 'exists' | 'skipped' }> {
  await seedReference(pool);
  // Fail closed: only an explicit development (or test) environment gets the well-known demo account.
  const allowed = opts.nodeEnv === 'development' || opts.nodeEnv === 'test';
  if (!allowed || !opts.demoPassword) return { demoUser: 'skipped' };
  return { demoUser: (await seedDemoUser(pool, opts.demoPassword)) ? 'created' : 'exists' };
}

async function main() {
  loadEnvFile();
  const config = loadConfig();
  const pool = createPool(config.databaseUrl, 2);
  try {
    const { demoUser } = await runSeed(pool, { nodeEnv: config.nodeEnv, demoPassword: config.seedDemoPassword });
    console.info('Seeded zones, cars and rewards.');
    if (demoUser === 'skipped') {
      console.warn('Demo user NOT created (NODE_ENV is not development, or SEED_DEMO_PASSWORD is not set).');
    } else {
      console.info(demoUser === 'created' ? `Created demo user ${DEMO_EMAIL}.` : `Demo user ${DEMO_EMAIL} already exists.`);
    }
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
