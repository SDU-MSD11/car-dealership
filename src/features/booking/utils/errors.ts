import { isApiError } from '@/utils/api';

export type BookingFailure = 'declined' | 'unavailable' | 'active' | 'validation' | 'auth' | 'network' | 'unknown' | 'other';

/**
 * Thrown when a request got no answer (network error) and the follow-up check of the real state failed as well:
 * the booking or the return may or may not have happened.
 */
export class BookingOutcomeUnknownError extends Error {
  readonly action: 'book' | 'return';

  constructor(action: 'book' | 'return') {
    super(
      action === 'book'
        ? 'We got no confirmation from the server, so your booking may or may not have gone through. Check Booking before you try again.'
        : 'We got no confirmation from the server, so the car may or may not be returned. Check Booking before you try again.',
    );
    this.name = 'BookingOutcomeUnknownError';
    this.action = action;
  }
}

export const classifyBookingError = (e: unknown): BookingFailure => {
  if (e instanceof BookingOutcomeUnknownError) return 'unknown';
  if (!isApiError(e)) return 'other';
  switch (e.code) {
    case 'CARD_DECLINED':
      return 'declined';
    case 'CAR_UNAVAILABLE':
      return 'unavailable';
    case 'ACTIVE_BOOKING_EXISTS':
      return 'active';
    case 'VALIDATION_ERROR':
      return 'validation';
    case 'UNAUTHORIZED':
      return 'auth';
    case 'NETWORK_ERROR':
      return 'network';
    default:
      return 'other';
  }
};

/** Short inline message for a failed booking attempt that is not a card decline. */
export const bookingErrorMessage = (e: unknown): string => {
  switch (classifyBookingError(e)) {
    case 'unavailable':
      return 'This car was just booked by someone else. Choose another car.';
    case 'active':
      return 'You already have an active booking. Return that car before booking another.';
    case 'validation':
      return isApiError(e) && e.fields ? Object.values(e.fields)[0] ?? e.message : 'Check the dates and card, then try again.';
    case 'network':
      return 'No connection. Check your internet and try again.';
    case 'auth':
      return 'Your session has ended. Sign in again to book.';
    case 'unknown':
      return (e as BookingOutcomeUnknownError).message;
    default:
      return 'Something went wrong. Try again.';
  }
};
