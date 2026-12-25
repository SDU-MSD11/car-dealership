import {
  ceilToQuarter,
  clampDate,
  defaultReturn,
  defaultSchedule,
  floorToQuarter,
  isDayAllowed,
  isValidSchedule,
  monthGrid,
  nextFullHour,
  pickupBounds,
  returnBounds,
  shiftReturn,
} from '@/features/booking/utils/schedule';
import { MAX_PICKUP_DAYS_AHEAD } from '@/utils/api';

const DAY = 86400000;
const now = new Date(2026, 11, 17, 9, 7);

describe('schedule', () => {
  it('defaults to the next full hour and two days later at 18:00', () => {
    const s = defaultSchedule(now);
    expect(s.pickup).toEqual(new Date(2026, 11, 17, 10, 0));
    expect(s.return).toEqual(new Date(2026, 11, 19, 18, 0));
    expect(nextFullHour(new Date(2026, 11, 17, 9, 0))).toEqual(new Date(2026, 11, 17, 10, 0));
    expect(nextFullHour(new Date(2026, 11, 17, 23, 30))).toEqual(new Date(2026, 11, 18, 0, 0));
    expect(defaultReturn(new Date(2026, 11, 31, 22, 0))).toEqual(new Date(2027, 0, 2, 18, 0));
  });

  it('rounds to quarters', () => {
    expect(ceilToQuarter(now)).toEqual(new Date(2026, 11, 17, 9, 15));
    expect(floorToQuarter(now)).toEqual(new Date(2026, 11, 17, 9, 0));
  });

  it('limits pick-up to now .. 90 days ahead', () => {
    const b = pickupBounds(now);
    expect(b.min.getTime()).toBeGreaterThanOrEqual(now.getTime());
    expect(b.max.getTime()).toBeLessThanOrEqual(now.getTime() + MAX_PICKUP_DAYS_AHEAD * DAY);
    expect(b.max.getTime()).toBeGreaterThan(now.getTime() + (MAX_PICKUP_DAYS_AHEAD - 1) * DAY);
  });

  it('never allows a return before the pick-up and caps rentals at 30 days', () => {
    const pickup = new Date(2026, 11, 18, 10, 0);
    const r = returnBounds(pickup);
    expect(r.min.getTime()).toBeGreaterThan(pickup.getTime());
    expect(r.max.getTime() - pickup.getTime()).toBe(30 * DAY);
    expect(clampDate(new Date(2026, 11, 18, 9, 0), r)).toEqual(r.min);
    expect(clampDate(new Date(2027, 5, 1), r)).toEqual(r.max);
    const inside = new Date(2026, 11, 20, 18, 0);
    expect(clampDate(inside, r)).toBe(inside);
  });

  it('keeps the rental length when the pick-up moves, within the limits', () => {
    const oldPickup = new Date(2026, 11, 18, 10, 0);
    const oldReturn = new Date(2026, 11, 20, 18, 0);
    const newPickup = new Date(2026, 11, 25, 12, 0);
    expect(shiftReturn(oldPickup, oldReturn, newPickup).getTime() - newPickup.getTime()).toBe(
      oldReturn.getTime() - oldPickup.getTime(),
    );
    const long = new Date(2027, 0, 17, 10, 0);
    expect(shiftReturn(oldPickup, long, newPickup).getTime() - newPickup.getTime()).toBe(30 * DAY);
  });

  it('knows which days are allowed', () => {
    const range = { min: new Date(2026, 11, 17, 9, 15), max: new Date(2026, 11, 20, 12, 0) };
    expect(isDayAllowed(2026, 11, 16, range)).toBe(false);
    expect(isDayAllowed(2026, 11, 17, range)).toBe(true);
    expect(isDayAllowed(2026, 11, 20, range)).toBe(true);
    expect(isDayAllowed(2026, 11, 21, range)).toBe(false);
  });

  it('builds Monday-first month grids', () => {
    const weeks = monthGrid(2026, 11); // Dec 2026 starts on Tuesday
    expect(weeks[0].slice(0, 3)).toEqual([null, 1, 2]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });

  it('validates a whole schedule', () => {
    const s = defaultSchedule(now);
    expect(isValidSchedule(s.pickup, s.return, now)).toBe(true);
    expect(isValidSchedule(s.pickup, new Date(s.pickup.getTime() - 1), now)).toBe(false);
    expect(isValidSchedule(s.pickup, new Date(s.pickup.getTime() + 31 * DAY), now)).toBe(false);
    expect(isValidSchedule(new Date(now.getTime() - 3 * 3600000), s.return, now)).toBe(false);
    expect(isValidSchedule(new Date(now.getTime() + 91 * DAY), new Date(now.getTime() + 92 * DAY), now)).toBe(false);
  });
});
