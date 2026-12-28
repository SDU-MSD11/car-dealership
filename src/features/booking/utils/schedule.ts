import { MAX_PICKUP_DAYS_AHEAD } from '@/utils/api';

export const MAX_RENTAL_DAYS = 30;
/** Shortest rental the picker will produce. */
export const MIN_RENTAL_MINUTES = 60;
export const MINUTE_STEP = 15;
const DAY_MS = 86400000;
const QUARTER_MS = MINUTE_STEP * 60000;

export interface DateRange {
  min: Date;
  max: Date;
}

/** Next full hour strictly after `now` (09:00:00 -> 10:00, 09:30 -> 10:00). */
export const nextFullHour = (now: Date): Date => {
  const d = new Date(now);
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return d;
};

/** Two days after the pick-up date, at 18:00. */
export const defaultReturn = (pickup: Date): Date => {
  const d = new Date(pickup);
  d.setDate(d.getDate() + 2);
  d.setHours(18, 0, 0, 0);
  return d;
};

export const defaultSchedule = (now: Date): { pickup: Date; return: Date } => {
  const pickup = nextFullHour(now);
  return { pickup, return: defaultReturn(pickup) };
};

export const ceilToQuarter = (d: Date): Date => new Date(Math.ceil(d.getTime() / QUARTER_MS) * QUARTER_MS);
export const floorToQuarter = (d: Date): Date => new Date(Math.floor(d.getTime() / QUARTER_MS) * QUARTER_MS);

/** Pick-up: from now (rounded up to a quarter) to MAX_PICKUP_DAYS_AHEAD days ahead. */
export const pickupBounds = (now: Date): DateRange => ({
  min: ceilToQuarter(now),
  max: floorToQuarter(new Date(now.getTime() + MAX_PICKUP_DAYS_AHEAD * DAY_MS - QUARTER_MS)),
});

/** Return: at least an hour after pick-up, at most 30 days after it. */
export const returnBounds = (pickup: Date): DateRange => ({
  min: new Date(pickup.getTime() + MIN_RENTAL_MINUTES * 60000),
  max: new Date(pickup.getTime() + MAX_RENTAL_DAYS * DAY_MS),
});

export const clampDate = (d: Date, { min, max }: DateRange): Date =>
  d.getTime() < min.getTime() ? new Date(min) : d.getTime() > max.getTime() ? new Date(max) : d;

/** A new pick-up keeps the rental length, clamped to what is allowed. */
export const shiftReturn = (oldPickup: Date, oldReturn: Date, newPickup: Date): Date => {
  const length = oldReturn.getTime() - oldPickup.getTime();
  return clampDate(new Date(newPickup.getTime() + length), returnBounds(newPickup));
};

/** True when `year/month/day` has at least one allowed moment. */
export const isDayAllowed = (year: number, month: number, day: number, range: DateRange): boolean => {
  const start = new Date(year, month, day, 0, 0, 0, 0).getTime();
  const end = new Date(year, month, day + 1, 0, 0, 0, 0).getTime() - 1;
  return end >= range.min.getTime() && start <= range.max.getTime();
};

/** Weeks (Monday first) of a month; null pads the days outside it. */
export const monthGrid = (year: number, month: number): (number | null)[][] => {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
};

export const isValidSchedule = (pickup: Date, ret: Date, now: Date): boolean => {
  const p = pickupBounds(now);
  const r = returnBounds(pickup);
  return (
    pickup.getTime() >= p.min.getTime() - 60 * 60000 &&
    pickup.getTime() <= p.max.getTime() &&
    ret.getTime() >= r.min.getTime() &&
    ret.getTime() <= r.max.getTime()
  );
};
