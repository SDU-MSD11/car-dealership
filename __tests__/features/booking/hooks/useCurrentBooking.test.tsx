import { useEffect } from 'react';
import { renderHook } from '@testing-library/react-native';
import { useFocusEffect } from 'expo-router';
import type { Booking } from '@/utils/api';
import { useBookingStore, useCurrentBooking } from '@/features/booking';
import { useAuthStore } from '@/store/useAuthStore';

const loadCurrent = jest.fn().mockResolvedValue(null);

describe('useCurrentBooking', () => {
  beforeEach(() => {
    loadCurrent.mockClear();
    (useFocusEffect as jest.Mock).mockImplementation((cb: () => void) => {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      useEffect(cb, [cb]);
    });
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
    useBookingStore.setState({ current: null, status: 'ready', error: null, loadCurrent });
  });
  afterEach(() => (useFocusEffect as jest.Mock).mockReset());

  it('refreshes on focus when signed in', () => {
    renderHook(() => useCurrentBooking());
    expect(loadCurrent).toHaveBeenCalledTimes(1);
  });

  it('does not load when signed out', () => {
    useAuthStore.setState({ status: 'signedOut' });
    const { result } = renderHook(() => useCurrentBooking());
    expect(loadCurrent).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
  });

  it('is loading while idle or loading with nothing to show', () => {
    useBookingStore.setState({ status: 'idle' });
    const idle = renderHook(() => useCurrentBooking());
    expect(idle.result.current.loading).toBe(true);
    idle.unmount();
    useBookingStore.setState({ status: 'loading' });
    expect(renderHook(() => useCurrentBooking()).result.current.loading).toBe(true);
  });

  it('keeps showing the booking while refreshing', () => {
    const b = { id: 'b1' } as Booking;
    useBookingStore.setState({ current: b, status: 'loading' });
    const { result } = renderHook(() => useCurrentBooking());
    expect(result.current.booking).toBe(b);
    expect(result.current.loading).toBe(false);
  });

  it('exposes an error only when there is no booking', () => {
    useBookingStore.setState({ status: 'error', error: 'offline' });
    const failed = renderHook(() => useCurrentBooking());
    expect(failed.result.current.error?.message).toBe('offline');
    failed.unmount();
    useBookingStore.setState({ current: { id: 'b1' } as Booking });
    expect(renderHook(() => useCurrentBooking()).result.current.error).toBeNull();
  });

  it('reload does nothing when signed out', () => {
    useAuthStore.setState({ status: 'signedOut' });
    const { result } = renderHook(() => useCurrentBooking());
    result.current.reload();
    expect(loadCurrent).not.toHaveBeenCalled();
  });
});
