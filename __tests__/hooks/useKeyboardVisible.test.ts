import { act, renderHook } from '@testing-library/react-native';
import { Keyboard, Platform } from 'react-native';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';

describe('useKeyboardVisible', () => {
  const original = Platform.OS;
  afterEach(() => {
    Platform.OS = original;
    jest.restoreAllMocks();
  });

  const capture = () => {
    const handlers: Record<string, () => void> = {};
    const remove = jest.fn();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, cb: () => void) => {
      handlers[event] = cb;
      return { remove };
    }) as never);
    return { handlers, remove };
  };

  it('tracks the keyboard on android', () => {
    Platform.OS = 'android';
    const { handlers, remove } = capture();
    const { result, unmount } = renderHook(() => useKeyboardVisible());
    expect(result.current).toBe(false);
    act(() => handlers.keyboardDidShow());
    expect(result.current).toBe(true);
    act(() => handlers.keyboardDidHide());
    expect(result.current).toBe(false);
    unmount();
    expect(remove).toHaveBeenCalledTimes(2);
  });

  it('uses the will events on iOS', () => {
    Platform.OS = 'ios';
    const { handlers } = capture();
    const { result } = renderHook(() => useKeyboardVisible());
    act(() => handlers.keyboardWillShow());
    expect(result.current).toBe(true);
  });

  it('does nothing on web', () => {
    Platform.OS = 'web';
    const spy = jest.spyOn(Keyboard, 'addListener');
    const { result } = renderHook(() => useKeyboardVisible());
    expect(result.current).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });
});
