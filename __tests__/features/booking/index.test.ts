import * as booking from '@/features/booking';

describe('booking public exports', () => {
  it.each([
    'useBookingStore',
    'useDueBooking',
    'useCurrentBooking',
    'useBookingById',
    'useNow',
    'DueBookingBanner',
    'BookingDetailsView',
    'BookingFailedView',
    'ConfirmationView',
    'ReceiptView',
    'CurrentBookingView',
    'ReturnSystemView',
    'ReturnConfirmedView',
    'DateTimeSheet',
    'ZoneSheet',
    'PriceBox',
    'ZoneMapStrip',
    'BookingGate',
    'saveReceipt',
    'buildReceiptText',
    'bookingPhase',
    'pointsEarned',
  ] as const)('exports %s', (name) => {
    expect(booking[name]).toEqual(expect.any(Function));
  });

  it('exports an empty draft', () => {
    expect(booking.EMPTY_DRAFT.carId).toBeNull();
  });
});
