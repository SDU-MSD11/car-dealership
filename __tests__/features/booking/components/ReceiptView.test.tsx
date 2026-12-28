import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { Booking } from '@/utils/api';
import { ReceiptView, useBookingStore } from '@/features/booking';
import * as receipt from '@/features/booking/utils/receipt';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { getBooking: jest.fn() } };
});

const zoneB = { id: 'zb', name: 'Zone B', place: 'Israels Plads', latitude: 1, longitude: 2 };
const booking = {
  id: 'b1', number: 'RK-20418', status: 'active',
  car: { maker: 'Toyota', model: 'Yaris', plate: 'DK 42 817', illustration: 'blue' },
  pickupZone: zoneB, dropoffZone: zoneB,
  pickupAt: new Date(2026, 11, 18, 10, 0).toISOString(), returnAt: new Date(2026, 11, 20, 18, 0).toISOString(),
  paidAt: new Date(2026, 11, 17, 9, 0).toISOString(), days: 3, pricePerDay: 349, subtotal: 1047, discount: 0, total: 1047,
  extraToPay: 0, card: { brand: 'Visa', last4: '4821' }, vatIncluded: 209.4,
} as unknown as Booking;

describe('ReceiptView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
    useBookingStore.setState({ current: booking, lastReturned: null });
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows the receipt lines and totals', async () => {
    render(<ReceiptView id="b1" />);
    expect(await screen.findByText('Receipt')).toBeTruthy();
    expect(screen.getByText('RK-20418')).toBeTruthy();
    expect(screen.getByText('Thu 17 Dec 2026')).toBeTruthy();
    expect(screen.getByText('18 to 20 Dec')).toBeTruthy();
    expect(screen.getByText('3 days at 349 kr')).toBeTruthy();
    expect(screen.getByText('Visa ending 4821')).toBeTruthy();
    expect(screen.getByTestId('receipt-total').props.children).toBe('1,047.00 kr');
    expect(screen.getByText('209.40 kr')).toBeTruthy();
    expect(screen.queryByText('Reward discount')).toBeNull();
  });

  it('shows the actual return time once the car has been returned, and nothing before', async () => {
    const { unmount } = render(<ReceiptView id="b1" />);
    expect(await screen.findByText('Receipt')).toBeTruthy();
    expect(screen.queryByText('Returned')).toBeNull();
    unmount();
    useBookingStore.setState({ current: { ...booking, status: 'returned', returnedAt: new Date(2026, 11, 20, 19, 5).toISOString() } as Booking });
    render(<ReceiptView id="b1" />);
    expect(await screen.findByText('Returned')).toBeTruthy();
    expect(screen.getByText('Sun 20 Dec, 19:05')).toBeTruthy();
  });

  it('shows the reward discount and a late fee only when present', async () => {
    useBookingStore.setState({ current: { ...booking, discount: 50, extraToPay: 349 } as Booking });
    render(<ReceiptView id="b1" />);
    expect(await screen.findByText('Reward discount')).toBeTruthy();
    expect(screen.getByText('-50 kr')).toBeTruthy();
    expect(screen.getByText('Late return, still to pay')).toBeTruthy();
    expect(screen.getByTestId('receipt-extra')).toBeTruthy();
    expect(screen.getByText('349.00 kr')).toBeTruthy();
  });

  it('puts the late fee after the total paid and nothing late above it', async () => {
    useBookingStore.setState({ current: { ...booking, extraToPay: 349 } as Booking });
    render(<ReceiptView id="b1" />);
    await screen.findByText('Total paid');
    const text = JSON.stringify(screen.toJSON());
    expect(text.indexOf('Late return, still to pay')).toBeGreaterThan(text.indexOf('Total paid'));
    expect(text.slice(0, text.indexOf('Total paid'))).not.toMatch(/Late return|extra to pay/);
  });

  it('looks unchanged without a late fee', async () => {
    render(<ReceiptView id="b1" />);
    await screen.findByText('Total paid');
    expect(screen.queryByText(/still to pay/)).toBeNull();
    expect(screen.queryByTestId('receipt-extra')).toBeNull();
  });

  it('really downloads or shares the receipt when pressing the button', async () => {
    const save = jest.spyOn(receipt, 'saveReceipt').mockResolvedValue('downloaded');
    render(<ReceiptView id="b1" />);
    fireEvent.press(await screen.findByRole('button', { name: 'Download receipt' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(booking));
    expect(await screen.findByText('Receipt downloaded.')).toBeTruthy();
  });

  it('confirms a share on phones', async () => {
    jest.spyOn(receipt, 'saveReceipt').mockResolvedValue('shared');
    render(<ReceiptView id="b1" />);
    fireEvent.press(await screen.findByRole('button', { name: 'Download receipt' }));
    expect(await screen.findByText('Receipt shared.')).toBeTruthy();
  });

  it('shows an error when saving fails and ignores double taps', async () => {
    let reject: (e: Error) => void = () => undefined;
    const save = jest.spyOn(receipt, 'saveReceipt').mockReturnValue(new Promise((_, r) => (reject = r)));
    render(<ReceiptView id="b1" />);
    const button = await screen.findByRole('button', { name: 'Download receipt' });
    act(() => {
      fireEvent.press(button);
      fireEvent.press(button);
    });
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => reject(new Error('x')));
    expect(await screen.findByText('Could not save the receipt. Try again.')).toBeTruthy();
  });

  it('goes back, or to the current booking when there is no history', async () => {
    render(<ReceiptView id="b1" />);
    fireEvent.press(await screen.findByRole('button', { name: 'Back' }));
    expect(router.back).toHaveBeenCalled();
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(router.replace).toHaveBeenCalledWith('/current-booking');
  });

  it('asks signed out users to sign in', async () => {
    useAuthStore.setState({ status: 'signedOut' });
    render(<ReceiptView id="b1" />);
    expect(await screen.findByText('Sign in to see your booking')).toBeTruthy();
  });
});
