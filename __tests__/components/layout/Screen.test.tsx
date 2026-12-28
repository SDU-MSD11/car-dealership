import { fireEvent, render } from '@testing-library/react-native';
import { Dimensions, Keyboard, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { act } from '@testing-library/react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '@/components/layout/Screen';

describe('Screen', () => {
  it('renders title, body and footer', () => {
    const { getByText, getByRole } = render(
      <Screen title="Car details" footer={<Text>footer</Text>}>
        <Text>body</Text>
      </Screen>,
    );
    expect(getByRole('header')).toBeTruthy();
    expect(getByText('Car details')).toBeTruthy();
    expect(getByText('body')).toBeTruthy();
    expect(getByText('footer')).toBeTruthy();
  });

  it('shows the step label and progress segments', () => {
    const { getByText, getByTestId } = render(<Screen title="Car details" step={{ current: 1 }} />);
    expect(getByText('Step 1 of 3')).toBeTruthy();
    expect(getByTestId('step-segment-1')).toBeTruthy();
  });

  it('shows a right slot and the larger result title', () => {
    const { getByText } = render(<Screen title="Car booked" titleVariant="result" right={<Text>R</Text>} />);
    expect(getByText('R')).toBeTruthy();
    expect(getByText('Car booked').props.className).toContain('text-result');
  });

  it('renders without a header and without scrolling', () => {
    const { UNSAFE_queryByType, getByText } = render(
      <Screen scroll={false} flush>
        <Text>map</Text>
      </Screen>,
    );
    expect(getByText('map')).toBeTruthy();
    expect(UNSAFE_queryByType(ScrollView)).toBeNull();
  });

  it('supports pull to refresh', () => {
    const onRefresh = jest.fn();
    const { UNSAFE_getByType } = render(
      <Screen title="x" onRefresh={onRefresh} refreshing>
        <Text>b</Text>
      </Screen>,
    );
    const control = UNSAFE_getByType(RefreshControl);
    expect(control.props.refreshing).toBe(true);
    fireEvent(control, 'refresh');
    expect(onRefresh).toHaveBeenCalled();
  });

  it('applies the top safe area inset', () => {
    (useSafeAreaInsets as jest.Mock).mockReturnValueOnce({ top: 47, bottom: 34, left: 0, right: 0 });
    const { getByTestId } = render(<Screen testID="s" title="x" />);
    expect(StyleSheet.flatten(getByTestId('s').props.style)).toMatchObject({ paddingTop: 47 });
  });

  describe('keyboard', () => {
    const original = Platform.OS;
    afterEach(() => {
      Platform.OS = original;
      jest.restoreAllMocks();
    });
    const setup = (bottom: number) => {
      Platform.OS = 'android';
      jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 1, fontScale: 1 });
      jest.spyOn(View.prototype as never, 'measureInWindow').mockImplementation(((cb: (...a: number[]) => void) => cb(0, 0, 390, bottom)) as never);
      const handlers: Record<string, (e?: unknown) => void> = {};
      jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, cb: (e?: unknown) => void) => {
        handlers[event] = cb;
        return { remove: jest.fn() };
      }) as never);
      const utils = render(<Screen testID="s" title="x" footer={<Text>f</Text>} />);
      return { handlers, utils };
    };
    const pad = (utils: ReturnType<typeof render>) => StyleSheet.flatten(utils.getByTestId('s').props.style).paddingBottom;

    it('lifts the footer above an Android keyboard that did not resize the window', () => {
      const { handlers, utils } = setup(844);
      expect(pad(utils)).toBe(0);
      act(() => handlers.keyboardDidShow({ endCoordinates: { height: 300, screenY: 844, width: 390 } }));
      expect(pad(utils)).toBe(300);
      act(() => handlers.keyboardDidHide());
      expect(pad(utils)).toBe(0);
    });

    it('adds nothing when the window was already resized', () => {
      const { handlers, utils } = setup(544);
      act(() => handlers.keyboardDidShow({ endCoordinates: { height: 300, screenY: 544, width: 390 } }));
      expect(pad(utils)).toBe(0);
    });
  });
});
