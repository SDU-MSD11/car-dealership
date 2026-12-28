import {
  capitalize,
  dayDiff,
  formatBags,
  formatCardLabel,
  formatDays,
  formatDayTime,
  formatDistance,
  formatDuration,
  formatKr,
  formatKrDecimals,
  formatLongDate,
  formatPickupSentence,
  formatRentalRange,
  formatSeats,
  formatShortDateTime,
  formatTime,
  formatTimeLeft,
  formatWalk,
  formatWalkAway,
  formatWeekday,
  formatWeekdayLong,
  getInitials,
} from '@/utils/format';

// Local-time dates (device time): Fri 18 Dec 2026
const d = (day: number, h = 0, m = 0, month = 11) => new Date(2026, month, day, h, m);

describe('format', () => {
  it('formats kr', () => {
    expect(formatKr(349)).toBe('349 kr');
    expect(formatKr(1047)).toBe('1,047 kr');
    expect(formatKr(0)).toBe('0 kr');
    expect(formatKr(-250)).toBe('-250 kr');
    expect(formatKrDecimals(1047)).toBe('1,047.00 kr');
    expect(formatKrDecimals(209.4)).toBe('209.40 kr');
    expect(formatKrDecimals(-5)).toBe('-5.00 kr');
  });

  it('formats dates and times', () => {
    expect(d(18).getDay()).toBe(5);
    expect(formatTime(d(18, 9, 5))).toBe('09:05');
    expect(formatWeekday(d(18))).toBe('Fri');
    expect(formatWeekdayLong(d(18))).toBe('Friday');
    expect(formatShortDateTime(d(18, 10))).toBe('Fri 18 Dec, 10:00');
    expect(formatLongDate(d(17))).toBe('Thu 17 Dec 2026');
  });

  it('formats Today / Tomorrow', () => {
    const now = d(18, 12);
    expect(dayDiff(d(18, 18), now)).toBe(0);
    expect(formatDayTime(d(18, 18), now)).toBe('Today, 18:00');
    expect(formatDayTime(d(19, 10), now)).toBe('Tomorrow, 10:00');
    expect(formatDayTime(d(20, 10), now)).toBe('Sun 20 Dec, 10:00');
  });

  it('formats time left and durations', () => {
    const now = d(18, 16, 40);
    expect(formatTimeLeft(d(18, 18), now)).toBe('1 hour 20 min left');
    expect(formatTimeLeft(d(18, 17, 25), now)).toBe('45 min left');
    expect(formatTimeLeft(d(18, 18, 40), now)).toBe('2 hours left');
    expect(formatTimeLeft(d(18, 16, 40), now)).toBe('Due now');
    expect(formatTimeLeft(d(18, 16, 30), now)).toBe('Overdue by 10 min');
    expect(formatDuration(1500)).toBe('1 day 1 hour');
    expect(formatDuration(0)).toBe('0 min');
    expect(formatDuration(61)).toBe('1 hour 1 min');
  });

  it('formats walking distance', () => {
    expect(formatWalk(3)).toBe('3 min walk');
    expect(formatWalk(0)).toBe('1 min walk');
    expect(formatWalk(90, 7200)).toBe('7.2 km away');
    expect(formatWalk(125, 10000)).toBe('10 km away');
    expect(formatWalk(90)).toBe('7.2 km away');
    expect(formatWalkAway(3)).toBe('3 min walk away');
    expect(formatWalkAway(90, 7200)).toBe('7.2 km away');
    expect(formatDistance(850)).toBe('850 m');
    expect(formatDistance(2400)).toBe('2.4 km');
    expect(formatDistance(3000)).toBe('3 km');
  });

  it('formats rental ranges and sentences', () => {
    expect(formatRentalRange(d(18), d(20))).toBe('18 to 20 Dec');
    expect(formatRentalRange(d(18), d(18))).toBe('18 Dec');
    expect(formatRentalRange(d(30), d(2, 0, 0, 0))).toBe('30 Dec to 2 Jan');
    expect(formatRentalRange(new Date(2026, 11, 30), new Date(2027, 11, 2))).toBe('30 Dec to 2 Dec');
    const now = d(17, 9);
    expect(formatPickupSentence(d(18, 10), now)).toBe('Pick up tomorrow at 10:00');
    expect(formatPickupSentence(d(17, 18), now)).toBe('Pick up today at 18:00');
    expect(formatPickupSentence(d(21, 10), now)).toBe('Pick up Monday at 10:00');
  });

  it('formats small labels', () => {
    expect(formatCardLabel('Visa', '4821')).toBe('Visa ending 4821');
    expect(getInitials('Freja Holm')).toBe('FH');
    expect(getInitials('  madonna ')).toBe('M');
    expect(getInitials('')).toBe('?');
    expect(formatDays(1)).toBe('1 day');
    expect(formatDays(3)).toBe('3 days');
    expect(formatSeats(1)).toBe('1 seat');
    expect(formatSeats(5)).toBe('5 seats');
    expect(formatBags(2)).toBe('2 large bags');
    expect(formatBags(1)).toBe('1 large bag');
    expect(capitalize('petrol')).toBe('Petrol');
    expect(capitalize('')).toBe('');
  });
});
