import { act, fireEvent, render } from '@testing-library/react-native';
import { Dimensions, Keyboard, Modal, Platform, Text, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';

describe('BottomSheet', () => {
  it('shows its title and content when visible and closes', () => {
    const onClose = jest.fn();
    const { getByText, getAllByLabelText } = render(
      <BottomSheet visible onClose={onClose} title="Pick a card"><Text>body</Text></BottomSheet>,
    );
    expect(getByText('Pick a card')).toBeTruthy();
    expect(getByText('body')).toBeTruthy();
    fireEvent.press(getAllByLabelText('Close')[0]);
    expect(onClose).toHaveBeenCalled();
  });

  it('renders nothing when hidden', () => {
    const { queryByText } = render(
      <BottomSheet visible={false} onClose={jest.fn()}><Text>body</Text></BottomSheet>,
    );
    expect(queryByText('body')).toBeNull();
  });

  it('copes with a missing title', () => {
    const { getByText } = render(<BottomSheet visible onClose={jest.fn()}><Text>b</Text></BottomSheet>);
    expect(getByText('b')).toBeTruthy();
  });

  it('closes on the Android back button (the Modal request to close)', () => {
    const onClose = jest.fn();
    const { UNSAFE_getByType } = render(<BottomSheet visible onClose={onClose}><Text>b</Text></BottomSheet>);
    UNSAFE_getByType(Modal).props.onRequestClose();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('makes the Modal edge-to-edge on Android so the navigation bar inset is counted once', () => {
    const { UNSAFE_getByType } = render(<BottomSheet visible onClose={jest.fn()}><Text>b</Text></BottomSheet>);
    expect(UNSAFE_getByType(Modal).props.statusBarTranslucent).toBe(true);
    expect(UNSAFE_getByType(Modal).props.navigationBarTranslucent).toBe(true);
  });

  it('keeps tall content scrollable', () => {
    const { UNSAFE_getByType } = render(<BottomSheet visible onClose={jest.fn()}><Text>b</Text></BottomSheet>);
    const { ScrollView } = jest.requireActual('react-native');
    expect(UNSAFE_getByType(ScrollView).props.keyboardShouldPersistTaps).toBe('handled');
  });

  describe('keyboard', () => {
    const original = Platform.OS;
    afterEach(() => {
      Platform.OS = original;
      jest.restoreAllMocks();
    });

    const open = (os: 'ios' | 'android', show: string, hide: string) => {
      Platform.OS = os;
      const handlers: Record<string, (e?: unknown) => void> = {};
      jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, cb: (e?: unknown) => void) => {
        handlers[event] = cb;
        return { remove: jest.fn() };
      }) as never);
      const utils = render(<BottomSheet visible onClose={jest.fn()} title="Card"><Text>body</Text></BottomSheet>);
      return { handlers, utils, show, hide };
    };

    const margin = (utils: ReturnType<typeof render>) => {
      const sheet = utils.getByTestId('bottom-sheet');
      return (Array.isArray(sheet.props.style) ? Object.assign({}, ...sheet.props.style.flat()) : sheet.props.style).marginBottom;
    };

    it.each([
      ['android', 'keyboardDidShow', 'keyboardDidHide', { height: 300, screenY: 844, width: 390 }],
      ['ios', 'keyboardWillShow', 'keyboardWillHide', { height: 300, screenY: 544, width: 390 }],
    ] as const)('lifts the sheet above the %s keyboard by the measured overlap and drops it again', (os, show, hide, coords) => {
      jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 1, fontScale: 1 });
      // The full-window wrapper still ends at the bottom of the screen (no resize).
      jest.spyOn(View.prototype as never, 'measureInWindow').mockImplementation(((cb: (...a: number[]) => void) => cb(0, 0, 390, 844)) as never);
      const { handlers, utils } = open(os, show, hide);
      expect(margin(utils)).toBeUndefined();
      act(() => handlers[show]({ endCoordinates: coords }));
      expect(margin(utils)).toBe(300);
      act(() => handlers[hide]());
      expect(margin(utils)).toBeUndefined();
    });

    it('does not lift the sheet a second time when the system already resized the window', () => {
      jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 1, fontScale: 1 });
      jest.spyOn(View.prototype as never, 'measureInWindow').mockImplementation(((cb: (...a: number[]) => void) => cb(0, 0, 390, 544)) as never);
      const { handlers, utils } = open('android', 'keyboardDidShow', 'keyboardDidHide');
      act(() => handlers.keyboardDidShow({ endCoordinates: { height: 300, screenY: 544, width: 390 } }));
      expect(margin(utils)).toBeUndefined();
    });

    it('ignores a floating iPad keyboard', () => {
      jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 1, fontScale: 1 });
      jest.spyOn(View.prototype as never, 'measureInWindow').mockImplementation(((cb: (...a: number[]) => void) => cb(0, 0, 390, 844)) as never);
      const { handlers, utils } = open('ios', 'keyboardWillShow', 'keyboardWillHide');
      act(() => handlers.keyboardWillChangeFrame({ endCoordinates: { height: 260, screenY: 300, width: 320 } }));
      expect(margin(utils)).toBeUndefined();
    });
  });
});
