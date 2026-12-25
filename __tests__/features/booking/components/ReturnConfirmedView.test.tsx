import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { Booking } from '@/utils/api';
import { ReturnConfirmedView, useBookingStore } from '@/features/booking';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { getBooking: jest.fn() } };
});

const zoneB = { id: 'zb', name: 'Zone B', place: 'Israels Plads', latitude: 1, longitude: 2 };
const returned = {
  id: 'b1', number: 'RK-20418', status: 'returned',
  car: { maker: 'Toyota', model: 'Yaris', plate: 'DK 42 817', illustration: 'blue' },
  pickupZone: zoneB, dropoffZone: zoneB, days: 3, total: 1047, extraToPay: 0,
  pickupAt: new Date(2026, 11, 18, 10, 0).toISOString(), returnAt: new Date(2026, 11, 20, 18, 0).toISOString(),
  returnedAt: new Date(2026, 11, 20, 16, 45).toISOString(),
} as unknown as Booking;

describe('ReturnConfirmedView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
    useBookingStore.setState({ current: null, lastReturned: returned });
  });

  it('shows the result with extra to pay, total paid and points earned', async () => {
    render(<ReturnConfirmedView id="b1" />);
    expect(await screen.findByText('Car returned')).toBeTruthy();
    expect(screen.getByText('Your rental has ended')).toBeTruthy();
    expect(screen.getByText('The car is locked. Your receipt is ready in the app.')).toBeTruthy();
    expect(screen.queryByText(/email/i)).toBeNull();
    expect(screen.getByText('Sun 20 Dec, 16:45')).toBeTruthy();
    expect(screen.getByText('Zone B, Israels Plads')).toBeTruthy();
    expect(screen.getByText('RK-20418')).toBeTruthy();
    expect(screen.getByText('0 kr')).toBeTruthy();
    expect(screen.getByText('1,047 kr')).toBeTruthy();
    expect(screen.getByText('+104')).toBeTruthy();
    expect(screen.queryByText(/came back after the agreed time/)).toBeNull();
  });

  it('explains the extra amount after a late return', async () => {
    useBookingStore.setState({ lastReturned: { ...returned, extraToPay: 349 } as Booking });
    render(<ReturnConfirmedView id="b1" />);
    expect(await screen.findByText('349 kr')).toBeTruthy();
    expect(screen.getByText(/came back after the agreed time/)).toBeTruthy();
  });

  it('lists the late fee after the total paid as still to pay, never above it', async () => {
    useBookingStore.setState({ lastReturned: { ...returned, extraToPay: 349 } as Booking });
    render(<ReturnConfirmedView id="b1" />);
    await screen.findByText('Late fee, still to pay');
    const text = JSON.stringify(screen.toJSON());
    expect(text.indexOf('Late fee, still to pay')).toBeGreaterThan(text.indexOf('Total paid'));
    expect(screen.queryByText('Extra to pay')).toBeNull();
    expect(screen.getByText(/has not been charged yet/)).toBeTruthy();
  });

  it('keeps the rows as they were without a late fee', async () => {
    render(<ReturnConfirmedView id="b1" />);
    expect(await screen.findByText('Extra to pay')).toBeTruthy();
    expect(screen.getByText('0 kr')).toBeTruthy();
    expect(screen.queryByText('Late fee, still to pay')).toBeNull();
  });

  it('resets the booking tab and goes home so back can not return into the finished rental', async () => {
    render(<ReturnConfirmedView id="b1" />);
    fireEvent.press(await screen.findByRole('button', { name: 'Back to Home' }));
    expect(router.dismissTo).toHaveBeenCalledWith('/current-booking');
    expect(router.navigate).toHaveBeenCalledWith('/');
  });

  it('shows an empty state without an id and asks signed out users to sign in', async () => {
    const view = render(<ReturnConfirmedView />);
    expect(await screen.findByText('Nothing returned yet')).toBeTruthy();
    view.unmount();
    useAuthStore.setState({ status: 'signedOut' });
    render(<ReturnConfirmedView id="b1" />);
    expect(await screen.findByText('Sign in to see your booking')).toBeTruthy();
  });
});
