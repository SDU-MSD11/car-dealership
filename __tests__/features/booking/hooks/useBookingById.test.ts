import { act, renderHook, waitFor } from '@testing-library/react-native';
import { api } from '@/utils/api';
import type { Booking } from '@/utils/api';
import { useBookingById, useBookingStore } from '@/features/booking';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { getBooking: jest.fn() } };
});
const getBooking = (api as unknown as { getBooking: jest.Mock }).getBooking;

describe('useBookingById', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useBookingStore.setState({ current: null, lastReturned: null });
  });

  it('uses the current booking from the store without a request', async () => {
    const b = { id: 'b1' } as Booking;
    useBookingStore.setState({ current: b });
    const { result } = renderHook(() => useBookingById('b1'));
    await waitFor(() => expect(result.current.data).toBe(b));
    expect(getBooking).not.toHaveBeenCalled();
  });

  it('uses the last returned booking', async () => {
    const b = { id: 'b2' } as Booking;
    useBookingStore.setState({ lastReturned: b });
    const { result } = renderHook(() => useBookingById('b2'));
    await waitFor(() => expect(result.current.data).toBe(b));
    expect(getBooking).not.toHaveBeenCalled();
  });

  it('does not hand one account\'s booking to the next account', async () => {
    const { useAuthStore } = jest.requireActual('@/store/useAuthStore');
    useAuthStore.setState({ status: 'signedIn', token: 't', user: { id: 'u1' } });
    getBooking.mockResolvedValueOnce({ id: 'b9', number: 'A' });
    const { result } = renderHook(() => useBookingById('b9'));
    await waitFor(() => expect(result.current.data).toEqual({ id: 'b9', number: 'A' }));
    getBooking.mockRejectedValueOnce(new Error('404'));
    await act(async () => useAuthStore.setState({ status: 'signedIn', token: 't2', user: { id: 'u2' } }));
    await waitFor(() => expect(getBooking).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.error).toBeTruthy());
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
  });

  it('asks the API for any other booking', async () => {
    getBooking.mockResolvedValue({ id: 'b3' });
    const { result } = renderHook(() => useBookingById('b3'));
    await waitFor(() => expect(result.current.data).toEqual({ id: 'b3' }));
    expect(getBooking).toHaveBeenCalledWith('b3');
  });

  it('exposes the error and resolves null without an id', async () => {
    getBooking.mockRejectedValue(new Error('nope'));
    const failing = renderHook(() => useBookingById('b4'));
    await waitFor(() => expect(failing.result.current.error?.message).toBe('nope'));
    const none = renderHook(() => useBookingById(undefined));
    await waitFor(() => expect(none.result.current.loading).toBe(false));
    expect(none.result.current.data).toBeNull();
  });
});
