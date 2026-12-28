import { act, renderHook } from '@testing-library/react-native';
import type { Booking } from '@/utils/api';
import { useBookingStore, useDueBooking } from '@/features/booking';
import { useAuthStore } from '@/store/useAuthStore';
import { DEFAULT_SETTINGS, usePreferencesStore } from '@/store/usePreferencesStore';

const loadCurrent = jest.fn().mockResolvedValue(null);
const at = (h: number, dayOffset = 0) => new Date(2026, 11, 18 + dayOffset, h, 0).toISOString();
const booking = (returnAt: string, status: Booking['status'] = 'active') =>
  ({ id: 'b1', status, pickupAt: at(8, -2), returnAt }) as Booking;

describe('useDueBooking', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 18, 12, 0) });
    loadCurrent.mockClear();
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
    usePreferencesStore.setState({ settings: { ...DEFAULT_SETTINGS, returnReminders: true } });
    useBookingStore.setState({ current: null, status: 'ready', loadCurrent });
  });
  afterEach(() => jest.useRealTimers());

  it('returns the booking when it is due today', () => {
    const b = booking(at(18));
    useBookingStore.setState({ current: b });
    expect(renderHook(() => useDueBooking()).result.current).toBe(b);
  });

  it('returns an overdue booking', () => {
    const b = booking(at(18, -1));
    useBookingStore.setState({ current: b });
    expect(renderHook(() => useDueBooking()).result.current).toBe(b);
  });

  it('returns null when the booking is due later than today', () => {
    useBookingStore.setState({ current: booking(at(18, 1)) });
    expect(renderHook(() => useDueBooking()).result.current).toBeNull();
  });

  it('returns null when return reminders are off', () => {
    usePreferencesStore.setState({ settings: { ...DEFAULT_SETTINGS, returnReminders: false } });
    useBookingStore.setState({ current: booking(at(18)) });
    expect(renderHook(() => useDueBooking()).result.current).toBeNull();
  });

  it('returns null when signed out, with no booking or with a returned one', () => {
    useBookingStore.setState({ current: booking(at(18), 'returned') });
    const returned = renderHook(() => useDueBooking());
    expect(returned.result.current).toBeNull();
    returned.unmount();
    useBookingStore.setState({ current: null });
    const none = renderHook(() => useDueBooking());
    expect(none.result.current).toBeNull();
    none.unmount();
    useBookingStore.setState({ current: booking(at(18)) });
    useAuthStore.setState({ status: 'signedOut' });
    expect(renderHook(() => useDueBooking()).result.current).toBeNull();
  });

  it('loads the booking once when idle and signed in', () => {
    useBookingStore.setState({ status: 'idle' });
    renderHook(() => useDueBooking());
    expect(loadCurrent).toHaveBeenCalledTimes(1);
  });

  it('does not load when signed out', () => {
    useAuthStore.setState({ status: 'signedOut' });
    useBookingStore.setState({ status: 'idle' });
    renderHook(() => useDueBooking());
    expect(loadCurrent).not.toHaveBeenCalled();
  });

  it('turns due when the clock passes midnight of the return day', () => {
    useBookingStore.setState({ current: booking(at(18, 1)) });
    const { result } = renderHook(() => useDueBooking());
    expect(result.current).toBeNull();
    act(() => {
      jest.setSystemTime(new Date(2026, 11, 19, 7, 0));
      jest.advanceTimersByTime(61000);
    });
    expect(result.current).not.toBeNull();
  });
});
