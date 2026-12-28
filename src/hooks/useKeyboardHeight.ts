import { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';
import type { KeyboardEvent, LayoutChangeEvent, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface KeyboardFrame {
  height: number;
  screenY: number;
  width: number;
}

/** Latest keyboard frame reported by the OS, or null while hidden (always null on web). */
function useKeyboardFrame(): KeyboardFrame | null {
  const [frame, setFrame] = useState<KeyboardFrame | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const ios = Platform.OS === 'ios';
    const onShow = (e: KeyboardEvent) => {
      const c = e?.endCoordinates;
      const height = Math.max(0, c?.height ?? 0);
      setFrame(height > 0 ? { height, screenY: c?.screenY ?? 0, width: c?.width ?? 0 } : null);
    };
    const onHide = () => setFrame(null);
    const subs = [
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', onShow),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', onHide),
    ];
    // iOS also changes the frame without hiding (emoji keyboard, predictive bar).
    if (ios) subs.push(Keyboard.addListener('keyboardWillChangeFrame', onShow));
    return () => subs.forEach((s) => s.remove());
  }, []);
  return frame;
}

/** Height in px of the software keyboard (0 when hidden, always 0 on web). Only the raw OS value: prefer useKeyboardOverlap. */
export function useKeyboardHeight(): number {
  return useKeyboardFrame()?.height ?? 0;
}

/**
 * Where the top edge of the keyboard is, in window coordinates, or null when it is hidden or covers nothing.
 *
 * Android (React Native ReactRootView.checkForKeyboardEvents): the event height is `ime.bottom - systemBars.bottom`, so
 * the navigation bar is NOT part of it, while `screenY` is only the real top edge when the window was resized. With
 * edge-to-edge (always on for targetSdk 36 / Expo SDK 57, see updateEdgeToEdgeFeatureFlag) `adjustResize` no longer
 * resizes the activity, and the Modal dialog window sets adjustResize itself, so which one happens differs per window.
 * The top edge is therefore derived from the height: screen height - navigation bar inset - height.
 * iOS: `screenY` is the real top edge. A floating or split iPad keyboard is narrower than the app window and covers
 * nothing we lay out, so it is ignored.
 */
export function useKeyboardTop(): number | null {
  const frame = useKeyboardFrame();
  const insets = useSafeAreaInsets();
  if (!frame) return null;
  const screen = Dimensions.get('screen');
  if (Platform.OS === 'ios') {
    // Compared with the window, not the screen: a docked keyboard in iPad Split View is as wide as the app window.
    if (frame.width > 0 && frame.width < Dimensions.get('window').width - 1) return null;
    return frame.screenY;
  }
  return screen.height - insets.bottom - frame.height;
}

/**
 * How many px of the view that `ref` is attached to are covered by the keyboard. The measured view must not be the one
 * that moves in response (its bottom edge is the reference), and the measurement is repeated when the view is laid out,
 * so a window that the system resizes itself gives 0 and the space is never made twice.
 */
export function useKeyboardOverlap(): { ref: React.RefObject<View | null>; onLayout: (e: LayoutChangeEvent) => void; overlap: number } {
  const ref = useRef<View>(null);
  const top = useKeyboardTop();
  const [overlap, setOverlap] = useState(0);
  const measure = useCallback(() => {
    if (top === null) {
      setOverlap(0);
      return;
    }
    ref.current?.measureInWindow((_x, y, _w, h) => setOverlap(Math.max(0, Math.round(y + h - top))));
  }, [top]);
  useEffect(measure, [measure]);
  return { ref, onLayout: measure, overlap };
}
