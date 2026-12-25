import type { Booking } from '@/utils/api';
import {
  bookingPhase,
  bookingProgress,
  formatReturnBy,
  isDueByToday,
  lowerZone,
  pointsEarned,
  returnChecklist,
  zoneRowTitle,
} from '@/features/booking/utils/status';

const b = { pickupAt: new Date(2026, 11, 18, 10, 0).toISOString(), returnAt: new Date(2026, 11, 20, 18, 0).toISOString() };

describe('booking status utils', () => {
  it('finds the phase', () => {
    expect(bookingPhase(b, new Date(2026, 11, 18, 9, 0))).toBe('upcoming');
    expect(bookingPhase(b, new Date(2026, 11, 19, 9, 0))).toBe('active');
    expect(bookingPhase(b, new Date(2026, 11, 20, 18, 1))).toBe('overdue');
  });

  it('computes progress between 0 and 1', () => {
    expect(bookingProgress(b, new Date(2026, 11, 17))).toBe(0);
    expect(bookingProgress(b, new Date(2026, 11, 21))).toBe(1);
    expect(bookingProgress(b, new Date(2026, 11, 19, 14, 0))).toBeCloseTo(0.5, 1);
    expect(bookingProgress({ pickupAt: b.returnAt, returnAt: b.pickupAt }, new Date())).toBe(1);
  });

  it('is due today or earlier, not tomorrow', () => {
    expect(isDueByToday(b, new Date(2026, 11, 20, 8, 0))).toBe(true);
    expect(isDueByToday(b, new Date(2026, 11, 22, 8, 0))).toBe(true);
    expect(isDueByToday(b, new Date(2026, 11, 19, 8, 0))).toBe(false);
  });

  it('builds a checklist that depends on the fuel type', () => {
    expect(returnChecklist('petrol', 'Zone B')[0]).toEqual({ icon: 'fuel', text: 'Fill up the tank' });
    expect(returnChecklist('diesel', 'Zone B')[0].text).toBe('Fill up the tank');
    expect(returnChecklist('electric', 'Zone B')[0].text).toBe('Charge the battery');
    expect(returnChecklist('electric', 'Zone B').map((i) => i.text)).not.toContain('Fill up the tank');
    expect(returnChecklist('hybrid', 'Zone B')[0].text).toMatch(/charge/);
    expect(returnChecklist('petrol', 'Zone B')[2].text).toBe('Park inside zone B');
    expect(lowerZone('Zone C')).toBe('zone C');
  });

  it('shows one zone when equal, otherwise "Zone B to Zone C"', () => {
    const zb = { id: 'b', name: 'Zone B', place: 'Israels Plads' };
    const zc = { id: 'c', name: 'Zone C', place: 'Nørrebro' };
    expect(zoneRowTitle(zb, zb)).toBe('Zone B, Israels Plads');
    expect(zoneRowTitle(zb, zc)).toBe('Zone B to Zone C');
  });

  it('computes the points like the server (3 day 1047 kr rental gives 104)', () => {
    const returned = { pickupAt: b.pickupAt, days: 3, total: 1047 };
    expect(pointsEarned({ ...returned, returnedAt: new Date(2026, 11, 20, 16, 45).toISOString() })).toBe(104);
    expect(pointsEarned({ ...returned, returnedAt: new Date(2026, 11, 18, 9, 0).toISOString() })).toBe(0);
    expect(pointsEarned({ ...returned, returnedAt: new Date(2026, 11, 18, 20, 0).toISOString() })).toBe(34);
    expect(pointsEarned({ ...returned, returnedAt: null })).toBe(0);
  });

  it('formats the return time', () => {
    expect(formatReturnBy(b.returnAt, new Date(2026, 11, 20, 8, 0))).toBe('Today by 18:00');
    expect(formatReturnBy(b.returnAt, new Date(2026, 11, 19, 8, 0))).toBe('Sun 20 Dec by 18:00');
  });
});
