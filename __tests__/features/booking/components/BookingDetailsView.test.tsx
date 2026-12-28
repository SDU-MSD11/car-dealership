import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Redirect, router } from 'expo-router';
import { ApiError, api } from '@/utils/api';
import type { Booking, Car, PaymentCard, Quote, Zone } from '@/utils/api';
import { BookingDetailsView, EMPTY_DRAFT, useBookingStore } from '@/features/booking';
import { usePaymentCardStore } from '@/features/payments';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return {
    ...actual,
    api: {
      getCar: jest.fn(),
      listZones: jest.fn(),
      listCards: jest.fn(),
      quoteBooking: jest.fn(),
      createBooking: jest.fn(),
      getCurrentBooking: jest.fn(),
      addCard: jest.fn(),
      setDefaultCard: jest.fn(),
      deleteCard: jest.fn(),
    },
  };
});

const mocked = api as unknown as Record<string, jest.Mock>;
const zoneB: Zone = { id: 'zb', name: 'Zone B', place: 'Israels Plads', latitude: 55.68, longitude: 12.57 };
const zoneC: Zone = { id: 'zc', name: 'Zone C', place: 'Nørrebro', latitude: 55.69, longitude: 12.55 };
const car = {
  id: 'c1', maker: 'Toyota', model: 'Yaris', plate: 'DK 42 817', pricePerDay: 349, seats: 5, fuel: 'petrol',
  transmission: 'Manual', largeBags: 2, size: 'medium', illustration: 'blue', description: '', latitude: 1, longitude: 2,
  zone: zoneB, distanceMeters: 240, walkMinutes: 3,
} as Car;
const visa = (over: Partial<PaymentCard> = {}): PaymentCard => ({ id: 'k1', brand: 'Visa', last4: '4821', expMonth: 12, expYear: 2099, isDefault: true, ...over });
const declineCard = visa({ id: 'k2', last4: '0002', isDefault: false });
const quote: Quote = { days: 3, pricePerDay: 349, subtotal: 1047, reward: null, total: 1047 };

const NOW = new Date(2026, 11, 17, 9, 7);
const ONLY_DATE = ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] as const;

const renderView = (props: Partial<React.ComponentProps<typeof BookingDetailsView>> = {}) =>
  render(<BookingDetailsView carId="c1" {...props} />);
const ready = async () => screen.findByText('Booking details');

describe('BookingDetailsView', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW, doNotFake: [...ONLY_DATE] });
    jest.clearAllMocks();
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
    useBookingStore.setState({ current: null, status: 'idle', draft: EMPTY_DRAFT });
    usePaymentCardStore.getState().clear();
    mocked.getCar.mockResolvedValue(car);
    mocked.listZones.mockResolvedValue([zoneB, zoneC]);
    mocked.listCards.mockResolvedValue([visa(), declineCard]);
    mocked.quoteBooking.mockResolvedValue(quote);
  });
  afterEach(() => jest.useRealTimers());

  it('sends signed out users to login and back to this screen', () => {
    useAuthStore.setState({ status: 'signedOut' });
    renderView();
    expect(Redirect).toHaveBeenCalledWith(
      { href: { pathname: '/home/login-register', params: { carId: 'c1', next: '/home/booking-details?carId=c1' } } },
      undefined,
    );
  });

  it('shows loading while the session is checked and an empty state without a car', () => {
    useAuthStore.setState({ status: 'loading' });
    const view = renderView();
    expect(screen.getByRole('progressbar')).toBeTruthy();
    view.unmount();
    useAuthStore.setState({ status: 'signedIn' });
    render(<BookingDetailsView />);
    fireEvent.press(screen.getByRole('button', { name: 'Choose a car' }));
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('defaults to the next full hour and two days later at 18:00', async () => {
    renderView();
    await ready();
    expect(await screen.findByText('Thu 17 Dec, 10:00')).toBeTruthy();
    expect(screen.getByText('Sat 19 Dec, 18:00')).toBeTruthy();
    expect(screen.getByText('Zone B, Israels Plads')).toBeTruthy();
    expect(screen.getByText('Visa ending 4821')).toBeTruthy();
    expect(screen.getByText('349 kr per day')).toBeTruthy();
    expect(screen.getByText('Step 3 of 3')).toBeTruthy();
    await waitFor(() =>
      expect(mocked.quoteBooking).toHaveBeenCalledWith({
        carId: 'c1',
        pickupAt: new Date(2026, 11, 17, 10, 0).toISOString(),
        returnAt: new Date(2026, 11, 19, 18, 0).toISOString(),
      }),
    );
    expect(await screen.findByTestId('quote-total')).toBeTruthy();
  });

  it('shows a reward row only when the quote has a reward', async () => {
    mocked.quoteBooking.mockResolvedValue({ ...quote, reward: { id: 'r', kind: 'discount50', title: '50 kr off', discount: 50 }, total: 997 });
    renderView();
    expect(await screen.findByTestId('reward-row')).toBeTruthy();
    expect(screen.getByText('-50 kr')).toBeTruthy();
  });

  it('shows an error for the price with a retry', async () => {
    mocked.quoteBooking.mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline')).mockResolvedValue(quote);
    renderView();
    expect(await screen.findByText(/Could not calculate the price/)).toBeTruthy();
    fireEvent.press(screen.getByRole('link', { name: 'Try again' }));
    expect(await screen.findByTestId('quote-total')).toBeTruthy();
  });

  it('shows a car loading error with retry and a not found state', async () => {
    mocked.getCar.mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline')).mockResolvedValue(car);
    renderView();
    fireEvent.press(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Zone B, Israels Plads')).toBeTruthy();
  });

  it('shows not found for an unknown car', async () => {
    mocked.getCar.mockRejectedValue(new ApiError('NOT_FOUND', 'gone', 404));
    renderView();
    fireEvent.press(await screen.findByRole('button', { name: 'Choose another car' }));
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('keeps earlier choices for the same car', async () => {
    useBookingStore.setState({
      draft: { carId: 'c1', pickupAt: new Date(2026, 11, 20, 12, 0).toISOString(), returnAt: new Date(2026, 11, 22, 9, 0).toISOString(), dropoffZoneId: 'zc', cardId: 'k2' },
    });
    renderView();
    expect(await screen.findByText('Sun 20 Dec, 12:00')).toBeTruthy();
    expect(screen.getByText('Tue 22 Dec, 09:00')).toBeTruthy();
    expect(screen.getByText('Zone B to Zone C')).toBeTruthy();
    expect(screen.getByText('Visa ending 0002')).toBeTruthy();
  });

  it('starts fresh when the draft belongs to another car', async () => {
    useBookingStore.setState({ draft: { ...EMPTY_DRAFT, carId: 'other', pickupAt: new Date(2026, 11, 25, 12).toISOString(), returnAt: new Date(2026, 11, 26, 12).toISOString() } });
    renderView();
    expect(await screen.findByText('Thu 17 Dec, 10:00')).toBeTruthy();
  });

  it('shows one zone when pick-up and drop-off are equal, otherwise "Zone B to Zone C"', async () => {
    renderView();
    await screen.findByText('Zone B, Israels Plads');
    fireEvent.press(screen.getByRole('link', { name: 'Change Pick-up and drop-off' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Zone C, Nørrebro' }));
    expect(await screen.findByText('Zone B to Zone C')).toBeTruthy();
    expect(useBookingStore.getState().draft.dropoffZoneId).toBe('zc');
  });

  it('changes the pick-up and moves the return along, never before the pick-up', async () => {
    renderView();
    await screen.findByText('Thu 17 Dec, 10:00');
    fireEvent.press(screen.getByRole('link', { name: 'Change Pick-up' }));
    fireEvent.press(await screen.findByRole('button', { name: '22 December' }));
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Tue 22 Dec, 10:00')).toBeTruthy();
    expect(screen.getByText('Thu 24 Dec, 18:00')).toBeTruthy();
    const { pickupAt, returnAt } = useBookingStore.getState().draft;
    expect(new Date(returnAt as string).getTime()).toBeGreaterThan(new Date(pickupAt as string).getTime());
  });

  it('does not offer return days before the pick-up or beyond 30 days', async () => {
    renderView();
    await screen.findByText('Thu 17 Dec, 10:00');
    fireEvent.press(screen.getByRole('link', { name: 'Change Return' }));
    expect(await screen.findByText('Rentals last at most 30 days.')).toBeTruthy();
    expect(screen.getByRole('button', { name: '16 December' }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('button', { name: '17 December' }).props.accessibilityState.disabled).toBe(false);
    for (let i = 0; i < 2; i++) fireEvent.press(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByRole('button', { name: '31 January' }).props.accessibilityState.disabled).toBe(true);
  });

  it('changes the return time', async () => {
    renderView();
    await screen.findByText('Sat 19 Dec, 18:00');
    fireEvent.press(screen.getByRole('link', { name: 'Change Return' }));
    fireEvent.press(await screen.findByRole('button', { name: '21 December' }));
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Mon 21 Dec, 18:00')).toBeTruthy();
  });

  it('changes the card from the picker', async () => {
    renderView();
    await screen.findByText('Visa ending 4821');
    fireEvent.press(screen.getByRole('link', { name: 'Change Pay with' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Pay with Visa ending 0002' }));
    expect(await screen.findByText('Visa ending 0002')).toBeTruthy();
    expect(useBookingStore.getState().draft.cardId).toBe('k2');
  });

  it('opens the card sheet when asked to (back from a declined payment) and clears the param', async () => {
    renderView({ sheet: 'card' });
    expect(await screen.findByRole('button', { name: 'Pay with Visa ending 0002' })).toBeTruthy();
    expect(router.setParams).toHaveBeenCalledWith({ sheet: undefined });
  });

  it('opens the card sheet again on a second decline (the param comes back after it was cleared)', async () => {
    const view = renderView({ sheet: 'card' });
    expect(await screen.findByRole('button', { name: 'Pay with Visa ending 0002' })).toBeTruthy();
    fireEvent.press(screen.getAllByLabelText('Close')[0]);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Pay with Visa ending 0002' })).toBeNull());
    // expo-router cleared the param after the first time...
    view.rerender(<BookingDetailsView carId="c1" sheet={undefined} />);
    // ...and the second decline brings "Change card" back with sheet=card.
    view.rerender(<BookingDetailsView carId="c1" sheet="card" />);
    expect(await screen.findByRole('button', { name: 'Pay with Visa ending 0002' })).toBeTruthy();
    expect(router.setParams).toHaveBeenCalledTimes(2);
  });

  it('invites the user to add a card when none is saved', async () => {
    mocked.listCards.mockResolvedValue([]);
    renderView();
    expect(await screen.findByText('No card saved')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Add card Pay with' })).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Book car' }));
    expect(await screen.findByTestId('card-number-input')).toBeTruthy();
    expect(mocked.createBooking).not.toHaveBeenCalled();
  });

  it('adds a card without sending the full number anywhere', async () => {
    mocked.listCards.mockResolvedValue([]);
    mocked.addCard.mockResolvedValue(visa({ id: 'k9', last4: '4242' }));
    renderView();
    await screen.findByText('No card saved');
    mocked.listCards.mockResolvedValue([visa({ id: 'k9', last4: '4242' })]);
    fireEvent.press(screen.getByRole('link', { name: 'Add card Pay with' }));
    fireEvent.changeText(await screen.findByTestId('card-number-input'), '4242 4242 4242 4242');
    fireEvent.changeText(screen.getByTestId('card-expiry-input'), '12/99');
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save card' }));
    });
    expect(await screen.findByText('Visa ending 4242')).toBeTruthy();
    expect(mocked.addCard).toHaveBeenCalledWith({ brand: 'Visa', last4: '4242', expMonth: 12, expYear: 2099 });
    const everything = Object.values(mocked).flatMap((m) => m.mock.calls);
    expect(JSON.stringify(everything)).not.toContain('4242424242424242');
    expect(JSON.stringify(everything)).not.toContain('4242 4242 4242 4242');
    expect(JSON.stringify(useBookingStore.getState().draft)).not.toContain('4242424242424242');
  });

  it('books the car and goes to the confirmation without leaving the flow in the back stack', async () => {
    mocked.createBooking.mockResolvedValue({ id: 'b1', total: 1047 } as Booking);
    renderView();
    await screen.findByTestId('quote-total');
    fireEvent.press(screen.getByRole('button', { name: 'Book car' }));
    await waitFor(() => expect(router.navigate).toHaveBeenCalled());
    expect(mocked.createBooking).toHaveBeenCalledWith({
      carId: 'c1',
      pickupAt: new Date(2026, 11, 17, 10, 0).toISOString(),
      returnAt: new Date(2026, 11, 19, 18, 0).toISOString(),
      dropoffZoneId: 'zb',
      cardId: 'k1',
    });
    expect(router.dismissTo).toHaveBeenCalledWith('/');
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/booking/confirmation', params: { id: 'b1' } });
  });

  it('tells the confirmation when the booking total differs from the price the user saw', async () => {
    mocked.createBooking.mockResolvedValue({ id: 'b1', total: 1100 } as Booking);
    renderView();
    await screen.findByTestId('quote-total');
    fireEvent.press(screen.getByRole('button', { name: 'Book car' }));
    await waitFor(() => expect(router.navigate).toHaveBeenCalled());
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/booking/confirmation', params: { id: 'b1', quoted: '1047' } });
  });

  describe('the price shown is the price charged', () => {
    const changeReturnTo21st = async () => {
      fireEvent.press(screen.getByRole('link', { name: 'Change Return' }));
      fireEvent.press(await screen.findByRole('button', { name: '21 December' }));
      fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    };
    const bookButton = () => screen.getByRole('button', { name: 'Book car' });

    it('disables Book car and hides the old price while the new dates are being priced', async () => {
      renderView();
      await screen.findByTestId('quote-total');
      expect(bookButton().props.accessibilityState.disabled).toBe(false);

      let resolve: (q: Quote) => void = () => undefined;
      mocked.quoteBooking.mockReturnValue(new Promise<Quote>((r) => (resolve = r)));
      await changeReturnTo21st();

      expect(await screen.findByText('Mon 21 Dec, 18:00')).toBeTruthy();
      expect(screen.queryByTestId('quote-total')).toBeNull();
      expect(screen.getByLabelText('Calculating the price')).toBeTruthy();
      expect(bookButton().props.accessibilityState.disabled).toBe(true);
      fireEvent.press(bookButton());
      expect(mocked.createBooking).not.toHaveBeenCalled();

      await act(async () => resolve({ ...quote, days: 5, subtotal: 1745, total: 1745 }));
      expect((await screen.findByTestId('quote-total'))).toBeTruthy();
      expect(bookButton().props.accessibilityState.disabled).toBe(false);
    });

    it('does not leave the old price valid when the new quote fails', async () => {
      renderView();
      await screen.findByTestId('quote-total');
      mocked.quoteBooking.mockRejectedValue(new ApiError('NETWORK_ERROR', 'offline'));
      await changeReturnTo21st();
      expect(await screen.findByText(/Could not calculate the price/)).toBeTruthy();
      expect(screen.queryByTestId('quote-total')).toBeNull();
      expect(bookButton().props.accessibilityState.disabled).toBe(true);
    });

    it('says the car is no longer available when the quote answers CAR_UNAVAILABLE', async () => {
      mocked.quoteBooking.mockRejectedValue(new ApiError('CAR_UNAVAILABLE', 'taken', 409));
      renderView();
      expect(await screen.findByText('This car is no longer available.')).toBeTruthy();
      expect(screen.queryByText(/Could not calculate the price|connection/)).toBeNull();
      expect(bookButton().props.accessibilityState.disabled).toBe(true);
      fireEvent.press(screen.getByRole('link', { name: 'Choose another car' }));
      expect(router.dismissTo).toHaveBeenCalledWith('/');
    });

    it('never books before a quote for this car and these dates has arrived', async () => {
      let resolve: (q: Quote) => void = () => undefined;
      mocked.quoteBooking.mockReturnValue(new Promise<Quote>((r) => (resolve = r)));
      renderView();
      await screen.findByText('Visa ending 4821');
      expect(bookButton().props.accessibilityState.disabled).toBe(true);
      await act(async () => resolve(quote));
      expect(bookButton().props.accessibilityState.disabled).toBe(false);
    });
  });

  it('ignores a second tap while a booking is being created', async () => {
    let resolve: (b: Booking) => void = () => undefined;
    mocked.createBooking.mockReturnValue(new Promise<Booking>((r) => (resolve = r)));
    renderView();
    await screen.findByTestId('quote-total');
    const button = screen.getByRole('button', { name: 'Book car' });
    act(() => {
      fireEvent.press(button);
      fireEvent.press(button);
      fireEvent.press(button);
    });
    expect(mocked.createBooking).toHaveBeenCalledTimes(1);
    await act(async () => resolve({ id: 'b1', total: 1047 } as Booking));
    expect(mocked.createBooking).toHaveBeenCalledTimes(1);
  });

  it('goes to the failure screen when the card is declined and keeps the draft', async () => {
    mocked.createBooking.mockRejectedValue(new ApiError('CARD_DECLINED', 'Declined', 402));
    renderView();
    await screen.findByTestId('quote-total');
    fireEvent.press(screen.getByRole('button', { name: 'Book car' }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith({ pathname: '/home/booking-failed', params: { carId: 'c1' } }));
    expect(router.navigate).not.toHaveBeenCalled();
    expect(useBookingStore.getState().draft).toMatchObject({ carId: 'c1', cardId: 'k1', dropoffZoneId: 'zb' });
    expect(screen.getByRole('button', { name: 'Book car' }).props.accessibilityState.disabled).toBe(false);
  });

  it('shows an inline message when the car was taken', async () => {
    mocked.createBooking.mockRejectedValue(new ApiError('CAR_UNAVAILABLE', 'taken', 409));
    renderView();
    await screen.findByTestId('quote-total');
    fireEvent.press(screen.getByRole('button', { name: 'Book car' }));
    expect(await screen.findByText(/booked by someone else/)).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('link', { name: 'Choose another car' }));
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('shows an inline message when an active booking exists', async () => {
    mocked.createBooking.mockRejectedValue(new ApiError('ACTIVE_BOOKING_EXISTS', 'x', 409));
    renderView();
    await screen.findByTestId('quote-total');
    fireEvent.press(screen.getByRole('button', { name: 'Book car' }));
    expect(await screen.findByText(/already have an active booking/)).toBeTruthy();
    fireEvent.press(screen.getByRole('link', { name: 'View your booking' }));
    expect(router.navigate).toHaveBeenCalledWith('/current-booking');
  });

  it('shows an inline message on a network error and allows another try', async () => {
    mocked.createBooking.mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline')).mockResolvedValue({ id: 'b1', total: 1047 } as Booking);
    mocked.getCurrentBooking.mockResolvedValueOnce(null);
    renderView();
    await screen.findByTestId('quote-total');
    fireEvent.press(screen.getByRole('button', { name: 'Book car' }));
    expect(await screen.findByText(/no confirmation/)).toBeTruthy();
    expect(screen.queryByText(/not been charged/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Check Booking' })).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Book car' }));
    await waitFor(() => expect(router.navigate).toHaveBeenCalled());
  });

  it('tells the user to check Booking when it is not known whether the booking went through', async () => {
    mocked.createBooking.mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline'));
    mocked.getCurrentBooking.mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'offline'));
    renderView();
    await screen.findByTestId('quote-total');
    fireEvent.press(screen.getByRole('button', { name: 'Book car' }));
    expect(await screen.findByText(/no confirmation/)).toBeTruthy();
    expect(screen.queryByText(/not been charged/)).toBeNull();
    fireEvent.press(screen.getByRole('link', { name: 'Check Booking' }));
    expect(router.navigate).toHaveBeenCalledWith('/current-booking');
  });

  it('goes back with the Back button', async () => {
    renderView();
    await screen.findByTestId('quote-total');
    fireEvent.press(within(screen.getByRole('button', { name: 'Back' })).getByText('Back'));
    expect(router.back).toHaveBeenCalled();
  });
});
