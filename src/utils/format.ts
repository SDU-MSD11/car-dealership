/** Formatters. All times are rendered in device-local time, English locale. */

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type DateInput = string | number | Date;
const toDate = (d: DateInput) => (d instanceof Date ? d : new Date(d));
const pad = (n: number) => String(n).padStart(2, '0');

const groupThousands = (intPart: string) => intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** 1047 -> "1,047 kr" (rounded to whole kr). */
export function formatKr(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}${groupThousands(String(Math.abs(rounded)))} kr`;
}

/** 1047 -> "1,047.00 kr" */
export function formatKrDecimals(amount: number): string {
  const [i, d] = Math.abs(amount).toFixed(2).split('.');
  return `${amount < 0 ? '-' : ''}${groupThousands(i)}.${d} kr`;
}

/** "18:00" */
export function formatTime(date: DateInput): string {
  const d = toDate(date);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "Fri" */
export function formatWeekday(date: DateInput): string {
  return WEEKDAYS_SHORT[toDate(date).getDay()];
}

/** "Friday" */
export function formatWeekdayLong(date: DateInput): string {
  return WEEKDAYS_LONG[toDate(date).getDay()];
}

/** "18 Dec" */
export function formatDayMonth(date: DateInput): string {
  const d = toDate(date);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** "Fri 18 Dec, 10:00" */
export function formatShortDateTime(date: DateInput): string {
  const d = toDate(date);
  return `${formatWeekday(d)} ${formatDayMonth(d)}, ${formatTime(d)}`;
}

/** "Thu 17 Dec 2026" */
export function formatLongDate(date: DateInput): string {
  const d = toDate(date);
  return `${formatWeekday(d)} ${formatDayMonth(d)} ${d.getFullYear()}`;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Whole local calendar days from `now` to `date` (0 = today, 1 = tomorrow, -1 = yesterday). */
export function dayDiff(date: DateInput, now: DateInput = new Date()): number {
  return Math.round((startOfDay(toDate(date)) - startOfDay(toDate(now))) / 86400000);
}

/** "Today, 18:00" / "Tomorrow, 10:00" / "Fri 18 Dec, 10:00" */
export function formatDayTime(date: DateInput, now: DateInput = new Date()): string {
  const d = toDate(date);
  const diff = dayDiff(d, now);
  if (diff === 0) return `Today, ${formatTime(d)}`;
  if (diff === 1) return `Tomorrow, ${formatTime(d)}`;
  return formatShortDateTime(d);
}

/** "1 hour 20 min left", "45 min left", "2 hours left", "Overdue by 10 min" */
export function formatTimeLeft(target: DateInput, now: DateInput = new Date()): string {
  const diffMin = Math.round((toDate(target).getTime() - toDate(now).getTime()) / 60000);
  if (diffMin < 0) return `Overdue by ${formatDuration(-diffMin)}`;
  if (diffMin === 0) return 'Due now';
  return `${formatDuration(diffMin)} left`;
}

/** 80 -> "1 hour 20 min", 120 -> "2 hours", 45 -> "45 min", 1500 -> "1 day 1 hour" */
export function formatDuration(totalMinutes: number): string {
  const minutes = Math.max(0, Math.round(totalMinutes));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);
  if (hours) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
  if (mins && !days) parts.push(`${mins} min`);
  return parts.length ? parts.join(' ') : '0 min';
}

/** 3 -> "3 min walk"; over 60 min: "1.2 km away" (from distanceMeters). */
export function formatWalk(walkMinutes: number, distanceMeters?: number): string {
  if (walkMinutes > 60) {
    const km = ((distanceMeters ?? walkMinutes * 80) / 1000).toFixed(1).replace(/\.0$/, '');
    return `${km} km away`;
  }
  return `${Math.max(1, Math.round(walkMinutes))} min walk`;
}

/** 3 -> "3 min walk away" (used under the car details price). */
export function formatWalkAway(walkMinutes: number, distanceMeters?: number): string {
  const base = formatWalk(walkMinutes, distanceMeters);
  return base.endsWith('away') ? base : `${base} away`;
}

/** Metres to "850 m" / "2.4 km". */
export function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1).replace(/\.0$/, '')} km`;
}

/** "18 to 20 Dec" (same month) or "30 Dec to 2 Jan". */
export function formatRentalRange(pickupAt: DateInput, returnAt: DateInput): string {
  const a = toDate(pickupAt);
  const b = toDate(returnAt);
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return a.getDate() === b.getDate() ? formatDayMonth(a) : `${a.getDate()} to ${formatDayMonth(b)}`;
  }
  return `${formatDayMonth(a)} to ${formatDayMonth(b)}`;
}

/** "Pick up Friday at 10:00" */
export function formatPickupSentence(pickupAt: DateInput, now: DateInput = new Date()): string {
  const d = toDate(pickupAt);
  const diff = dayDiff(d, now);
  const when = diff === 0 ? 'today' : diff === 1 ? 'tomorrow' : formatWeekdayLong(d);
  return `Pick up ${when} at ${formatTime(d)}`;
}

/** "RK-20418" stays as is; "Visa" + "4821" -> "Visa ending 4821". */
export const formatCardLabel = (brand: string, last4: string) => `${brand} ending ${last4}`;

/** "Freja Holm" -> "FH" */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

/** "3 days" / "1 day" */
export const formatDays = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

/** "5 seats" / "1 seat" */
export const formatSeats = (n: number) => `${n} ${n === 1 ? 'seat' : 'seats'}`;

/** "2 large bags" */
export const formatBags = (n: number) => `${n} large ${n === 1 ? 'bag' : 'bags'}`;

/** "petrol" -> "Petrol" */
export const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
