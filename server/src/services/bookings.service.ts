import type { PoolClient } from 'pg';
import type { AppContext } from '../context';
import { isPgError, one, withTransaction, type Db } from '../db/pool';
import { AppError, notFound } from '../errors';
import { DEFAULT_ORIGIN } from '../lib/geo';
import { CAR_COLS, carFrom, zoneCols, zoneFrom, type Row } from '../mappers';
import {
  MAX_DAYS,
  DAY_MS,
  billableDays,
  computePricing,
  lateDays,
  pointsForReturn,
  usedDays,
  type CarSize,
  type RewardCandidate,
} from './pricing';

/** Simulated payment: a card ending in this is always declined. */
export const DECLINED_LAST4 = '0002';
const PICKUP_GRACE_MS = 60 * 60 * 1000;
const MAX_ADVANCE_DAYS = 90;

const BOOKING_SELECT = `
  SELECT b.id, b.number, b.user_id, b.status, b.pickup_at, b.return_at, b.returned_at, b.days,
         b.price_per_day, b.subtotal, b.discount, b.total, b.extra_to_pay, b.card_brand, b.card_last4,
         b.paid_at, ${CAR_COLS}, ${zoneCols('pz', 'pz')}, ${zoneCols('dz', 'dz')}
    FROM bookings b
    JOIN cars c ON c.id = b.car_id
    JOIN zones z ON z.id = c.zone_id
    JOIN zones pz ON pz.id = b.pickup_zone_id
    JOIN zones dz ON dz.id = b.dropoff_zone_id`;

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);

function bookingFrom(r: Row) {
  return {
    id: r.id as string,
    number: r.number as string,
    status: r.status as 'active' | 'returned',
    car: carFrom(r, DEFAULT_ORIGIN),
    pickupZone: zoneFrom(r, 'pz'),
    dropoffZone: zoneFrom(r, 'dz'),
    pickupAt: iso(r.pickup_at)!,
    returnAt: iso(r.return_at)!,
    returnedAt: iso(r.returned_at),
    days: r.days as number,
    pricePerDay: r.price_per_day as number,
    subtotal: r.subtotal as number,
    discount: r.discount as number,
    total: r.total as number,
    extraToPay: r.extra_to_pay as number,
    card: { brand: r.card_brand as string, last4: r.card_last4 as string },
    paidAt: iso(r.paid_at)!,
    vatIncluded: Number(((r.total as number) * 0.2).toFixed(2)),
  };
}

export type BookingDto = ReturnType<typeof bookingFrom>;

async function fetchBooking(db: Db, where: string, params: unknown[]): Promise<BookingDto | null> {
  const row = await one<Row>(db, `${BOOKING_SELECT} WHERE ${where}`, params);
  return row ? bookingFrom(row) : null;
}

function validateWindow(ctx: AppContext, pickupAt: Date, returnAt: Date): void {
  if (returnAt.getTime() <= pickupAt.getTime()) {
    throw new AppError('VALIDATION_ERROR', 'Invalid request', { returnAt: 'Must be after pickupAt' });
  }
  if (returnAt.getTime() - pickupAt.getTime() > MAX_DAYS * DAY_MS) {
    throw new AppError('VALIDATION_ERROR', 'Invalid request', { returnAt: `Rentals are limited to ${MAX_DAYS} days` });
  }
  if (pickupAt.getTime() < ctx.now().getTime() - PICKUP_GRACE_MS) {
    throw new AppError('VALIDATION_ERROR', 'Invalid request', { pickupAt: 'Pickup cannot be in the past' });
  }
  if (pickupAt.getTime() > ctx.now().getTime() + MAX_ADVANCE_DAYS * DAY_MS) {
    throw new AppError('VALIDATION_ERROR', 'Invalid request', {
      pickupAt: `Pickup can be at most ${MAX_ADVANCE_DAYS} days ahead`,
    });
  }
}

async function rewardCandidates(db: Db, userId: string, lock: boolean): Promise<RewardCandidate[]> {
  const { rows } = await db.query<Row>(
    `SELECT ur.id, r.kind, r.title
       FROM user_rewards ur JOIN rewards r ON r.id = ur.reward_id
      WHERE ur.user_id = $1 AND ur.consumed_at IS NULL
      ORDER BY ur.seq ${lock ? 'FOR UPDATE OF ur' : ''}`,
    [userId],
  );
  return rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title }));
}

interface CarInfo {
  zoneId: string;
  size: CarSize;
  pricePerDay: number;
}

async function carInfo(db: Db, carId: string, lock: boolean): Promise<CarInfo> {
  const row = await one<Row>(
    db,
    `SELECT zone_id, size, price_per_day FROM cars WHERE id = $1 ${lock ? 'FOR UPDATE' : ''}`,
    [carId],
  );
  if (!row) throw notFound('Car');
  return { zoneId: row.zone_id, size: row.size, pricePerDay: row.price_per_day };
}

async function assertCarFree(db: Db, carId: string): Promise<void> {
  const busy = await one(db, "SELECT 1 FROM bookings WHERE car_id = $1 AND status = 'active'", [carId]);
  if (busy) throw new AppError('CAR_UNAVAILABLE', 'This car is no longer available');
}

export async function quote(
  ctx: AppContext,
  userId: string,
  input: { carId: string; pickupAt: Date; returnAt: Date },
) {
  validateWindow(ctx, input.pickupAt, input.returnAt);
  const car = await carInfo(ctx.pool, input.carId, false);
  await assertCarFree(ctx.pool, input.carId);
  const days = billableDays(input.pickupAt, input.returnAt);
  const p = computePricing(car, days, await rewardCandidates(ctx.pool, userId, false));
  return {
    days: p.days,
    pricePerDay: p.pricePerDay,
    subtotal: p.subtotal,
    reward: p.reward ? { id: p.reward.id, kind: p.reward.kind, title: p.reward.title, discount: p.reward.discount } : null,
    total: p.total,
  };
}

async function lockUser(db: PoolClient, userId: string): Promise<void> {
  const row = await one(db, 'SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
  if (!row) throw new AppError('UNAUTHORIZED', 'Account no longer exists');
}

export async function createBooking(
  ctx: AppContext,
  userId: string,
  input: { carId: string; pickupAt: Date; returnAt: Date; dropoffZoneId: string; cardId: string },
): Promise<BookingDto> {
  validateWindow(ctx, input.pickupAt, input.returnAt);
  const zone = await one(ctx.pool, 'SELECT 1 FROM zones WHERE id = $1', [input.dropoffZoneId]);
  if (!zone) throw notFound('Zone');
  const card = await one<Row>(ctx.pool, 'SELECT brand, last4, exp_month, exp_year FROM payment_cards WHERE id = $1 AND user_id = $2', [
    input.cardId,
    userId,
  ]);
  if (!card) throw notFound('Card');
  // A card is valid through the end of its expiry month.
  const t = ctx.now();
  if (card.exp_year < t.getUTCFullYear() || (card.exp_year === t.getUTCFullYear() && card.exp_month < t.getUTCMonth() + 1)) {
    throw new AppError('VALIDATION_ERROR', 'Invalid request', { cardId: 'Card has expired' });
  }

  try {
    return await withTransaction(ctx.pool, async (db) => {
      // Lock order is always user -> car so concurrent requests cannot deadlock.
      await lockUser(db, userId);
      const activeForUser = await one(db, "SELECT 1 FROM bookings WHERE user_id = $1 AND status = 'active'", [userId]);
      if (activeForUser) throw new AppError('ACTIVE_BOOKING_EXISTS', 'You already have an active booking');

      const car = await carInfo(db, input.carId, true);
      await assertCarFree(db, input.carId);

      const days = billableDays(input.pickupAt, input.returnAt);
      const pricing = computePricing(car, days, await rewardCandidates(db, userId, true));

      if (card.last4 === DECLINED_LAST4) {
        throw new AppError('CARD_DECLINED', 'Your card was declined');
      }

      const now = ctx.now();
      const inserted = await one<Row>(
        db,
        `INSERT INTO bookings
           (user_id, car_id, pickup_zone_id, dropoff_zone_id, pickup_at, return_at, days, price_per_day,
            subtotal, discount, total, card_brand, card_last4, paid_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
        [
          userId, input.carId, car.zoneId, input.dropoffZoneId, input.pickupAt, input.returnAt, days,
          car.pricePerDay, pricing.subtotal, pricing.discount, pricing.total, card.brand, card.last4, now,
        ],
      );
      const bookingId = inserted!.id as string;
      if (pricing.reward) {
        await db.query(
          'UPDATE user_rewards SET consumed_booking_id = $2, consumed_at = $3 WHERE id = $1 AND consumed_at IS NULL',
          [pricing.reward.id, bookingId, now],
        );
      }
      return (await fetchBooking(db, 'b.id = $1', [bookingId]))!;
    });
  } catch (err) {
    // Database backstops for races the explicit checks cannot see.
    if (isPgError(err, '23P01')) throw new AppError('CAR_UNAVAILABLE', 'This car is no longer available');
    if (isPgError(err, '23505', 'bookings_one_active_per_user')) {
      throw new AppError('ACTIVE_BOOKING_EXISTS', 'You already have an active booking');
    }
    throw err;
  }
}

export async function currentBooking(ctx: AppContext, userId: string): Promise<BookingDto | null> {
  return fetchBooking(ctx.pool, "b.user_id = $1 AND b.status = 'active' ORDER BY b.created_at DESC LIMIT 1", [userId]);
}

export async function getBooking(ctx: AppContext, userId: string, id: string): Promise<BookingDto> {
  const booking = await fetchBooking(ctx.pool, 'b.id = $1 AND b.user_id = $2', [id, userId]);
  if (!booking) throw notFound('Booking');
  return booking;
}

export async function returnBooking(ctx: AppContext, userId: string, id: string): Promise<BookingDto> {
  return withTransaction(ctx.pool, async (db) => {
    await lockUser(db, userId);
    const b = await one<Row>(
      db,
      'SELECT id, car_id, dropoff_zone_id, pickup_at, return_at, days, price_per_day, total, status FROM bookings WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [id, userId],
    );
    if (!b) throw notFound('Booking');
    if (b.status === 'active') {
      const now = ctx.now();
      const extra = lateDays(b.return_at, now) * b.price_per_day;
      await db.query('SELECT 1 FROM cars WHERE id = $1 FOR UPDATE', [b.car_id]);
      await db.query(
        "UPDATE bookings SET status = 'returned', returned_at = $2, extra_to_pay = $3 WHERE id = $1",
        [id, now, extra],
      );
      await db.query(
        `UPDATE cars SET zone_id = z.id, latitude = z.latitude, longitude = z.longitude
           FROM zones z WHERE z.id = $2 AND cars.id = $1`,
        [b.car_id, b.dropoff_zone_id],
      );
      await db.query('UPDATE users SET points = points + $2 WHERE id = $1', [userId, pointsForReturn(b.total, usedDays(b.pickup_at, now, b.days), b.days)]);
    }
    return (await fetchBooking(db, 'b.id = $1', [id]))!;
  });
}
