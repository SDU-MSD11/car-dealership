export const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_DAYS = 30;
export const BIGGER_CAR_CAP = 349;
export const DISCOUNT_50 = 50;

export type RewardKind = 'discount50' | 'biggerCar' | 'freeDay';
export type CarSize = 'small' | 'medium' | 'large';

export interface RewardCandidate {
  id: string;
  kind: RewardKind;
  title: string;
}

export interface Pricing {
  days: number;
  pricePerDay: number;
  subtotal: number;
  reward: (RewardCandidate & { discount: number }) | null;
  discount: number;
  total: number;
}

/** Started 24h blocks, at least one. Fri 10:00 -> Sun 18:00 is 3 days. */
export const billableDays = (pickupAt: Date, returnAt: Date): number =>
  Math.max(1, Math.ceil((returnAt.getTime() - pickupAt.getTime()) / DAY_MS));

/** Started days beyond the agreed return time. */
export const lateDays = (returnAt: Date, now: Date): number =>
  now.getTime() <= returnAt.getTime() ? 0 : Math.ceil((now.getTime() - returnAt.getTime()) / DAY_MS);

export const pointsFor = (total: number): number => Math.floor(total / 10);

/** Booked days actually used when the car comes back: 0 if returned before pickup, never more than booked. */
export const usedDays = (pickupAt: Date, now: Date, bookedDays: number): number =>
  now.getTime() <= pickupAt.getTime() ? 0 : Math.min(bookedDays, Math.ceil((now.getTime() - pickupAt.getTime()) / DAY_MS));

/** Points follow actual use: floor(total * usedDays / days / 10), so an instant return earns nothing. */
export const pointsForReturn = (total: number, used: number, bookedDays: number): number =>
  Math.floor((total * used) / (bookedDays * 10));

/** What a reward is worth on a given booking; 0 means it does not apply. */
export function rewardDiscount(
  kind: RewardKind,
  car: { size: CarSize; pricePerDay: number },
  days: number,
  subtotal: number,
): number {
  switch (kind) {
    case 'discount50':
      return Math.min(DISCOUNT_50, subtotal);
    case 'biggerCar':
      return car.size === 'large' ? days * (car.pricePerDay - Math.min(car.pricePerDay, BIGGER_CAR_CAP)) : 0;
    case 'freeDay':
      return car.size === 'small' ? Math.min(car.pricePerDay, subtotal) : 0;
  }
}

/**
 * Prices a booking. `candidates` are the user's redeemed, unused rewards oldest first; the first
 * one that actually reduces the price is applied (one reward per booking).
 */
export function computePricing(
  car: { size: CarSize; pricePerDay: number },
  days: number,
  candidates: RewardCandidate[],
): Pricing {
  const subtotal = days * car.pricePerDay;
  let reward: Pricing['reward'] = null;
  for (const c of candidates) {
    const discount = rewardDiscount(c.kind, car, days, subtotal);
    if (discount > 0) {
      reward = { ...c, discount };
      break;
    }
  }
  const discount = reward?.discount ?? 0;
  return { days, pricePerDay: car.pricePerDay, subtotal, reward, discount, total: Math.max(0, subtotal - discount) };
}
