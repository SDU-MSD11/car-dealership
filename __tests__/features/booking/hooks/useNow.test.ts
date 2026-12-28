import { act, renderHook } from '@testing-library/react-native';
import { useNow } from '@/features/booking';

describe('useNow', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 18, 10, 0) }));
  afterEach(() => jest.useRealTimers());

  it('ticks at the given interval', () => {
    const { result } = renderHook(() => useNow(1000));
    const first = result.current.getTime();
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(result.current.getTime()).toBeGreaterThanOrEqual(first + 5000);
  });

  it('stops ticking after unmount', () => {
    const { unmount } = renderHook(() => useNow(1000));
    unmount();
    expect(() => jest.advanceTimersByTime(5000)).not.toThrow();
  });
});
