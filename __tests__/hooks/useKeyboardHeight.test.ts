import { act, renderHook } from '@testing-library/react-native';
import { Dimensions, Keyboard, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight, useKeyboardOverlap, useKeyboardTop } from '@/hooks/useKeyboardHeight';

describe('useKeyboardHeight', () => {
  const original = Platform.OS;
  afterEach(() => {
    Platform.OS = original;
    jest.restoreAllMocks();
  });

  const capture = () => {
    const handlers: Record<string, (e?: unknown) => void> = {};
    const remove = jest.fn();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, cb: (e?: unknown) => void) => {
      handlers[event] = cb;
      return { remove };
    }) as never);
    return { handlers, remove };
  };

  it('reports the keyboard height on android', () => {
    Platform.OS = 'android';
    const { handlers, remove } = capture();
    const { result, unmount } = renderHook(() => useKeyboardHeight());
    expect(result.current).toBe(0);
    act(() => handlers.keyboardDidShow({ endCoordinates: { height: 280 } }));
    expect(result.current).toBe(280);
    act(() => handlers.keyboardDidHide());
    expect(result.current).toBe(0);
    unmount();
    expect(remove).toHaveBeenCalledTimes(2);
  });

  it('follows frame changes on iOS and tolerates events without coordinates', () => {
    Platform.OS = 'ios';
    const { handlers } = capture();
    const { result } = renderHook(() => useKeyboardHeight());
    act(() => handlers.keyboardWillShow({ endCoordinates: { height: 300 } }));
    expect(result.current).toBe(300);
    act(() => handlers.keyboardWillChangeFrame({ endCoordinates: { height: 340 } }));
    expect(result.current).toBe(340);
    act(() => handlers.keyboardWillChangeFrame({}));
    expect(result.current).toBe(0);
  });

  it('does nothing on web', () => {
    Platform.OS = 'web';
    const spy = jest.spyOn(Keyboard, 'addListener');
    const { result } = renderHook(() => useKeyboardHeight());
    expect(result.current).toBe(0);
    expect(spy).not.toHaveBeenCalled();
  });

  describe('keyboard top edge and overlap', () => {
    beforeEach(() => {
      jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 1, fontScale: 1 });
    });

    it('derives the android top edge from the height and the navigation bar inset, not from screenY', () => {
      Platform.OS = 'android';
      (useSafeAreaInsets as jest.Mock).mockReturnValue({ top: 0, bottom: 34, left: 0, right: 0 });
      const { handlers } = capture();
      const { result } = renderHook(() => useKeyboardTop());
      expect(result.current).toBeNull();
      // screenY is the (unresized) screen bottom here and must not be trusted.
      act(() => handlers.keyboardDidShow({ endCoordinates: { height: 300, screenY: 844, width: 390 } }));
      expect(result.current).toBe(844 - 34 - 300);
      act(() => handlers.keyboardDidHide());
      expect(result.current).toBeNull();
      (useSafeAreaInsets as jest.Mock).mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
    });

    it('uses the real screenY on iOS and ignores a floating keyboard', () => {
      Platform.OS = 'ios';
      const { handlers } = capture();
      const { result } = renderHook(() => useKeyboardTop());
      act(() => handlers.keyboardWillShow({ endCoordinates: { height: 300, screenY: 544, width: 390 } }));
      expect(result.current).toBe(544);
      act(() => handlers.keyboardWillChangeFrame({ endCoordinates: { height: 260, screenY: 300, width: 320 } }));
      expect(result.current).toBeNull();
    });

    it('counts a docked iPad keyboard in Split View (as wide as the window, narrower than the screen)', () => {
      Platform.OS = 'ios';
      (Dimensions.get as jest.Mock).mockImplementation((k: string) =>
        k === 'window' ? { width: 700, height: 1000, scale: 2, fontScale: 1 } : { width: 1024, height: 1000, scale: 2, fontScale: 1 },
      );
      const { handlers } = capture();
      const { result } = renderHook(() => useKeyboardTop());
      act(() => handlers.keyboardWillShow({ endCoordinates: { height: 300, screenY: 700, width: 700 } }));
      expect(result.current).toBe(700);
      act(() => handlers.keyboardWillChangeFrame({ endCoordinates: { height: 260, screenY: 300, width: 320 } }));
      expect(result.current).toBeNull();
    });

    const measureWith = (y: number, h: number) =>
      jest.spyOn(View.prototype as unknown as { measureInWindow: (cb: (...a: number[]) => void) => void }, 'measureInWindow').mockImplementation((cb) => cb(0, y, 390, h));

    const run = () => {
      const hook = renderHook(() => useKeyboardOverlap());
      // Attach a host view so that ref.current.measureInWindow exists.
      (hook.result.current.ref as { current: unknown }).current = new (View as unknown as new () => View)();
      return hook;
    };

    it('reports the covered part when the window is not resized (edge-to-edge)', () => {
      Platform.OS = 'android';
      (useSafeAreaInsets as jest.Mock).mockReturnValue({ top: 0, bottom: 34, left: 0, right: 0 });
      const { handlers } = capture();
      measureWith(0, 844); // the view still ends at the screen bottom
      const hook = run();
      act(() => handlers.keyboardDidShow({ endCoordinates: { height: 300, screenY: 844, width: 390 } }));
      act(() => hook.result.current.onLayout({} as never));
      expect(hook.result.current.overlap).toBe(844 - (844 - 34 - 300));
      (useSafeAreaInsets as jest.Mock).mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
    });

    it('reports nothing when the system already resized the window, so space is never made twice', () => {
      Platform.OS = 'android';
      (useSafeAreaInsets as jest.Mock).mockReturnValue({ top: 0, bottom: 34, left: 0, right: 0 });
      const { handlers } = capture();
      measureWith(0, 844 - 34 - 300); // the view now ends at the keyboard's top edge
      const hook = run();
      act(() => handlers.keyboardDidShow({ endCoordinates: { height: 300, screenY: 510, width: 390 } }));
      act(() => hook.result.current.onLayout({} as never));
      expect(hook.result.current.overlap).toBe(0);
      (useSafeAreaInsets as jest.Mock).mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
    });

    it('is 0 for a floating iPad keyboard and after the keyboard hides', () => {
      Platform.OS = 'ios';
      const { handlers } = capture();
      measureWith(0, 760);
      const hook = run();
      act(() => handlers.keyboardWillChangeFrame({ endCoordinates: { height: 260, screenY: 300, width: 320 } }));
      act(() => hook.result.current.onLayout({} as never));
      expect(hook.result.current.overlap).toBe(0);
      act(() => handlers.keyboardWillShow({ endCoordinates: { height: 300, screenY: 544, width: 390 } }));
      act(() => hook.result.current.onLayout({} as never));
      expect(hook.result.current.overlap).toBe(216);
      act(() => handlers.keyboardWillHide());
      expect(hook.result.current.overlap).toBe(0);
    });
  });
});
