import { MESSAGE_MAX_LENGTH, OPENING_HOURS, SUPPORT_PHONE } from '@/features/support';

describe('support constants', () => {
  it('uses an obviously fictional 555 number', () => {
    expect(SUPPORT_PHONE).toMatch(/^\+45( 00){4}$/);
  });

  it('lists weekday and weekend hours', () => {
    expect(OPENING_HOURS.map((h) => h.days)).toEqual(['Mon to Fri', 'Sat and Sun']);
    expect(OPENING_HOURS[0].hours).toBe('08:00 to 20:00');
    expect(OPENING_HOURS[1].hours).toBe('10:00 to 16:00');
  });

  it('limits the message length', () => {
    expect(MESSAGE_MAX_LENGTH).toBeGreaterThan(100);
  });
});
