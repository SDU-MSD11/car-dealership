import { ApiError } from '@/utils/api';
import { BookingOutcomeUnknownError, bookingErrorMessage, classifyBookingError } from '@/features/booking/utils/errors';

describe('booking errors', () => {
  it.each([
    ['CARD_DECLINED', 'declined'],
    ['CAR_UNAVAILABLE', 'unavailable'],
    ['ACTIVE_BOOKING_EXISTS', 'active'],
    ['VALIDATION_ERROR', 'validation'],
    ['UNAUTHORIZED', 'auth'],
    ['NETWORK_ERROR', 'network'],
    ['INTERNAL', 'other'],
  ] as const)('classifies %s as %s', (code, kind) => {
    expect(classifyBookingError(new ApiError(code, 'x'))).toBe(kind);
  });

  it('treats non API errors as other', () => {
    expect(classifyBookingError(new Error('x'))).toBe('other');
    expect(bookingErrorMessage(new Error('x'))).not.toMatch(/not been charged/);
  });

  it('gives a clear message per kind', () => {
    expect(bookingErrorMessage(new ApiError('CAR_UNAVAILABLE', 'x'))).toMatch(/booked by someone else/);
    expect(bookingErrorMessage(new ApiError('ACTIVE_BOOKING_EXISTS', 'x'))).toMatch(/already have an active booking/);
    expect(bookingErrorMessage(new ApiError('NETWORK_ERROR', 'x'))).toMatch(/No connection/);
    expect(bookingErrorMessage(new ApiError('NETWORK_ERROR', 'x'))).not.toMatch(/not been charged/);
    expect(bookingErrorMessage(new ApiError('UNAUTHORIZED', 'x'))).toMatch(/Sign in/);
    expect(bookingErrorMessage(new ApiError('VALIDATION_ERROR', 'x', 400, { cardId: 'This card has expired' }))).toBe('This card has expired');
    expect(bookingErrorMessage(new ApiError('VALIDATION_ERROR', 'x'))).toMatch(/Check the dates/);
  });

  it('says plainly that the outcome is unknown, without claiming no charge', () => {
    const e = new BookingOutcomeUnknownError('book');
    expect(classifyBookingError(e)).toBe('unknown');
    expect(bookingErrorMessage(e)).toMatch(/no confirmation.*may or may not have gone through.*Check Booking/);
    expect(bookingErrorMessage(e)).not.toMatch(/not been charged/);
    expect(new BookingOutcomeUnknownError('return').message).toMatch(/may or may not be returned/);
  });
});
