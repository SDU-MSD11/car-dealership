import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { Booking } from '@/utils/api';
import { ConfirmationView, useBookingStore } from '@/features/booking';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { getBooking: jest.fn() } };
});

const zoneB = { id: 'zb', name: 'Zone B', place: 'Israels Plads', latitude: 1, longitude: 2 };
const booking = {
  id: 'b1', number: 'RK-20418', status: 'active',
  car: { maker: 'Toyota', model: 'Yaris', plate: 'DK 42 817', illustration: 'blue', fuel: 'petrol' },
  pickupZone: zoneB, dropoffZone: zoneB,
  pickupAt: new Date(2026, 11, 18, 10, 0).toISOString(), returnAt: new Date(2026, 11, 20, 18, 0).toISOString(),
  total: 1047,
} as unknown as Booking;

describe('ConfirmationView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
    useBookingStore.setState({ current: booking, lastReturned: null });
  });

  it('shows the result as in the design with truthful receipt wording', async () => {
    render(<ConfirmationView id="b1" />);
    expect(await screen.findByText('Car booked')).toBeTruthy();
    expect(screen.getByText(/^Pick up (today|tomorrow|Friday) at 10:00$/)).toBeTruthy();
    expect(screen.getByText('Your receipt is ready in the app.')).toBeTruthy();
    expect(screen.queryByText(/email/i)).toBeNull();
    expect(screen.getByText('Plate DK 42 817')).toBeTruthy();
    expect(screen.getByText('Fri 18 Dec, 10:00')).toBeTruthy();
    expect(screen.getByText('Sun 20 Dec, 18:00')).toBeTruthy();
    expect(screen.getByText('Zone B, Israels Plads')).toBeTruthy();
    expect(screen.getByText('RK-20418')).toBeTruthy();
    expect(screen.getByText('1,047 kr')).toBeTruthy();
  });

  it('warns clearly when the total differs from the price the user saw', async () => {
    render(<ConfirmationView id="b1" quoted="997" />);
    expect(await screen.findByText('The price changed')).toBeTruthy();
    expect(screen.getByText(/You saw 997 kr but the booking total is 1,047 kr/)).toBeTruthy();
  });

  it('says nothing about the price when it is the one the user saw', async () => {
    render(<ConfirmationView id="b1" quoted="1047" />);
    await screen.findByText('Car booked');
    expect(screen.queryByText('The price changed')).toBeNull();
  });

  it('opens the receipt and replaces itself with the current booking so back can not return here', async () => {
    render(<ConfirmationView id="b1" />);
    fireEvent.press(await screen.findByRole('button', { name: 'View receipt' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/booking/receipt', params: { id: 'b1' } });
    fireEvent.press(screen.getByRole('button', { name: 'View booking' }));
    expect(router.replace).toHaveBeenCalledWith('/current-booking');
  });

  it('shows "Zone B to Zone C" when the drop-off zone differs', async () => {
    useBookingStore.setState({ current: { ...booking, dropoffZone: { ...zoneB, id: 'zc', name: 'Zone C' } } as Booking });
    render(<ConfirmationView id="b1" />);
    expect(await screen.findByText('Zone B to Zone C')).toBeTruthy();
  });

  it('asks signed out users to sign in', async () => {
    useAuthStore.setState({ status: 'signedOut' });
    render(<ConfirmationView id="b1" />);
    expect(await screen.findByText('Sign in to see your booking')).toBeTruthy();
  });

  it('shows an empty state without an id', async () => {
    render(<ConfirmationView />);
    expect(await screen.findByText('No active booking')).toBeTruthy();
  });
});
