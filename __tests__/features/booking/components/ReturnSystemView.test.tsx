import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useFocusEffect } from 'expo-router';
import { useEffect } from 'react';
import { ApiError } from '@/utils/api';
import type { Booking } from '@/utils/api';
import { ReturnSystemView, useBookingStore } from '@/features/booking';
import { BookingOutcomeUnknownError } from '@/features/booking/utils/errors';
import { useAuthStore } from '@/store/useAuthStore';

const zoneB = { id: 'zb', name: 'Zone B', place: 'Israels Plads', latitude: 55.68, longitude: 12.57 };
const booking = {
  id: 'b1', number: 'RK-20418', status: 'active',
  car: { maker: 'Toyota', model: 'Yaris', plate: 'DK 42 817', illustration: 'blue', fuel: 'petrol' },
  pickupZone: zoneB, dropoffZone: zoneB, days: 3, pricePerDay: 349,
  pickupAt: new Date(2026, 11, 18, 10, 0).toISOString(), returnAt: new Date(2026, 11, 20, 18, 0).toISOString(),
} as unknown as Booking;
const loadCurrent = jest.fn();
const returnBooking = jest.fn();

describe('ReturnSystemView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    loadCurrent.mockResolvedValue(booking);
    (useFocusEffect as jest.Mock).mockImplementation((cb: () => void) => {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      useEffect(cb, [cb]);
    });
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
    useBookingStore.setState({ current: booking, status: 'ready', error: null, loadCurrent, returnBooking });
    jest.useFakeTimers({ now: new Date(2026, 11, 20, 16, 40), doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance'] });
  });
  afterEach(() => {
    jest.useRealTimers();
    (useFocusEffect as jest.Mock).mockReset();
  });

  it('shows the car, drop-off zone, return time and the lock notice', () => {
    render(<ReturnSystemView />);
    expect(screen.getByRole('header', { name: 'Return car' })).toBeTruthy();
    expect(screen.getByText('Plate DK 42 817')).toBeTruthy();
    expect(screen.getByText('Zone B, Israels Plads')).toBeTruthy();
    expect(screen.getByText('Park in any free space in the zone.')).toBeTruthy();
    expect(screen.getByText('Today by 18:00')).toBeTruthy();
    expect(screen.getByText('You have 1 hour 20 min left.')).toBeTruthy();
    expect(screen.getByText('This locks the car and ends your rental.')).toBeTruthy();
  });

  it('warns when the return is overdue', () => {
    jest.setSystemTime(new Date(2026, 11, 20, 18, 30));
    render(<ReturnSystemView />);
    expect(screen.getByText(/You are 30 min late/)).toBeTruthy();
  });

  it('returns the car and replaces the screen with the result', async () => {
    returnBooking.mockResolvedValue({ ...booking, id: 'b1', status: 'returned' });
    render(<ReturnSystemView />);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Return car' }));
    });
    expect(returnBooking).toHaveBeenCalledWith('b1');
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/booking/return-confirmed', params: { id: 'b1' } });
  });

  it('only returns once on a double tap', async () => {
    let resolve: (b: Booking) => void = () => undefined;
    returnBooking.mockReturnValue(new Promise<Booking>((r) => (resolve = r)));
    render(<ReturnSystemView />);
    const button = screen.getByRole('button', { name: 'Return car' });
    act(() => {
      fireEvent.press(button);
      fireEvent.press(button);
    });
    expect(returnBooking).toHaveBeenCalledTimes(1);
    await act(async () => resolve(booking));
  });

  it('shows an error and lets the user try again', async () => {
    returnBooking.mockRejectedValueOnce(new BookingOutcomeUnknownError('return')).mockRejectedValueOnce(new Error('x'));
    render(<ReturnSystemView />);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Return car' }));
    });
    expect(screen.getByText(/no confirmation/)).toBeTruthy();
    expect(screen.queryByText(/not returned yet/)).toBeNull();
    fireEvent.press(screen.getByRole('link', { name: 'Check Booking' }));
    expect(router.navigate).toHaveBeenCalledWith('/current-booking');
    expect(router.replace).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Return car' }));
    });
    expect(screen.getByText('Could not return the car. Try again.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Check Booking' })).toBeNull();
  });

  it('says plainly that it does not know when the outcome of the return could not be checked', async () => {
    returnBooking.mockRejectedValueOnce(new BookingOutcomeUnknownError('return'));
    render(<ReturnSystemView />);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Return car' }));
    });
    expect(screen.getByText(/no confirmation.*Check Booking/)).toBeTruthy();
    expect(screen.queryByText(/not returned yet/)).toBeNull();
  });

  it('goes back', () => {
    render(<ReturnSystemView />);
    fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(router.back).toHaveBeenCalled();
  });

  it('shows an empty state without a booking', () => {
    useBookingStore.setState({ current: null });
    render(<ReturnSystemView />);
    expect(screen.getByText('No active booking')).toBeTruthy();
  });
});
