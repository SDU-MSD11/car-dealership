import { dayDiff, formatShortDateTime, formatTime } from '@/utils/format';
import type { Booking, Fuel } from '@/utils/api';

export type BookingPhase = 'upcoming' | 'active' | 'overdue';

/** upcoming = before pick-up, overdue = past the return time, active otherwise. */
export const bookingPhase = (booking: Pick<Booking, 'pickupAt' | 'returnAt'>, now: Date = new Date()): BookingPhase => {
  const t = now.getTime();
  if (t < new Date(booking.pickupAt).getTime()) return 'upcoming';
  if (t > new Date(booking.returnAt).getTime()) return 'overdue';
  return 'active';
};

/** Share of the rental that has passed, 0..1. */
export const bookingProgress = (booking: Pick<Booking, 'pickupAt' | 'returnAt'>, now: Date = new Date()): number => {
  const start = new Date(booking.pickupAt).getTime();
  const end = new Date(booking.returnAt).getTime();
  if (end <= start) return 1;
  return Math.min(1, Math.max(0, (now.getTime() - start) / (end - start)));
};

/** Return time falls today or earlier. */
export const isDueByToday = (booking: Pick<Booking, 'returnAt'>, now: Date = new Date()): boolean =>
  dayDiff(booking.returnAt, now) <= 0;

/** "Zone B" -> "zone B" (sentence style, as in the design). */
export const lowerZone = (name: string): string => name.replace(/^Zone/, 'zone');

export interface ChecklistItem {
  icon: 'fuel' | 'bag' | 'pin';
  text: string;
}

/** Return checklist, depends on how the car is powered. */
export const returnChecklist = (fuel: Fuel, zoneName: string): ChecklistItem[] => {
  const energy =
    fuel === 'electric'
      ? 'Charge the battery'
      : fuel === 'hybrid'
        ? 'Fill up the tank or charge the battery'
        : 'Fill up the tank';
  return [
    { icon: 'fuel', text: energy },
    { icon: 'bag', text: 'Take your things with you' },
    { icon: 'pin', text: `Park inside ${lowerZone(zoneName)}` },
  ];
};

/** "Zone B, Israels Plads" when pick-up and drop-off are the same zone, otherwise "Zone B to Zone C". */
export const zoneRowTitle = (
  pickup: { id: string; name: string; place: string },
  dropoff: { id: string; name: string; place: string },
): string =>
  pickup.id === dropoff.id ? `${pickup.name}, ${pickup.place}` : `${pickup.name} to ${dropoff.name}`;

const DAY_MS = 86400000;

/** Points a returned booking earned (the server's rule: total paid for the days actually used, 1 point per 10 kr). */
export const pointsEarned = (
  b: Pick<Booking, 'pickupAt' | 'returnedAt' | 'days' | 'total'>,
): number => {
  if (!b.returnedAt) return 0;
  const returned = new Date(b.returnedAt).getTime();
  const pickup = new Date(b.pickupAt).getTime();
  const usedDays = returned <= pickup ? 0 : Math.min(b.days, Math.ceil((returned - pickup) / DAY_MS));
  return Math.floor((b.total * usedDays) / Math.max(1, b.days) / 10);
};

/** "Today by 18:00" / "Fri 18 Dec by 18:00" */
export const formatReturnBy = (returnAt: string, now: Date = new Date()): string =>
  dayDiff(returnAt, now) === 0 ? `Today by ${formatTime(returnAt)}` : `${formatShortDateTime(returnAt)}`.replace(/, /, ' by ');
