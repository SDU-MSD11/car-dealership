import { act, fireEvent, render } from '@testing-library/react-native';
import { Keyboard } from 'react-native';
import Svg from 'react-native-svg';
import { TAB_ITEMS, TabBar } from '@/components/layout/TabBar';
import type { TabBarProps } from '@/components/layout/TabBar';

const routes = [
  { key: 'h', name: '(home)' },
  { key: 'b', name: '(booking)' },
  { key: 'p', name: '(profile)' },
  { key: 's', name: 'support' },
  { key: 'x', name: 'unknown' },
];

const setup = (index = 0, defaultPrevented = false) => {
  const navigation = { emit: jest.fn(() => ({ defaultPrevented })), navigate: jest.fn() };
  const props = {
    state: { routes, index },
    navigation,
    insets: { top: 0, bottom: 34, left: 0, right: 0 },
    descriptors: {},
  } as unknown as TabBarProps;
  return { navigation, ...render(<TabBar {...props} />) };
};

describe('TabBar', () => {
  it('draws the tab icons at scale 1.1 (the design glyph is 20px wide, 1.22 gave 22)', () => {
    const { UNSAFE_getAllByType } = setup();
    const a = 12 - 12 / 1.1;
    const b = 24 / 1.1;
    const boxes = UNSAFE_getAllByType(Svg).map((n) => n.props.viewBox);
    expect(boxes).toHaveLength(4);
    boxes.forEach((box: string) => expect(box).toBe(`${a} ${a} ${b} ${b}`));
  });

  it('renders the four tabs with labels and skips unknown routes', () => {
    const { getByText, queryByTestId } = setup();
    ['Home', 'Booking', 'Profile', 'Support'].forEach((label) => expect(getByText(label)).toBeTruthy());
    expect(queryByTestId('tab-unknown')).toBeNull();
    expect(Object.keys(TAB_ITEMS)).toEqual(['(home)', '(booking)', '(profile)', 'support']);
  });

  it('marks the active tab selected with a bold label', () => {
    const { getByTestId, getByText } = setup(1);
    expect(getByTestId('tab-(booking)').props.accessibilityState).toMatchObject({ selected: true });
    expect(getByTestId('tab-(home)').props.accessibilityState).toMatchObject({ selected: false });
    expect(getByText('Booking').props.className).toContain('font-body-bold');
    expect(getByText('Home').props.className).toContain('font-body ');
  });

  it('navigates to another tab and emits tabPress', () => {
    const { getByTestId, navigation } = setup(0);
    fireEvent.press(getByTestId('tab-support'));
    expect(navigation.emit).toHaveBeenCalledWith({ type: 'tabPress', target: 's', canPreventDefault: true });
    expect(navigation.navigate).toHaveBeenCalledWith('support');
  });

  it('only emits when pressing the focused tab or when prevented', () => {
    const focused = setup(0);
    fireEvent.press(focused.getByTestId('tab-(home)'));
    expect(focused.navigation.navigate).not.toHaveBeenCalled();
    const prevented = setup(0, true);
    fireEvent.press(prevented.getByTestId('tab-support'));
    expect(prevented.navigation.navigate).not.toHaveBeenCalled();
  });

  it('hides while the keyboard is open', () => {
    const handlers: Record<string, () => void> = {};
    const spy = jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, cb: () => void) => {
      handlers[event] = cb;
      return { remove: jest.fn() };
    }) as never);
    const { queryByTestId } = setup();
    expect(queryByTestId('tab-support')).toBeTruthy();
    act(() => handlers.keyboardWillShow?.());
    expect(queryByTestId('tab-support')).toBeNull();
    act(() => handlers.keyboardWillHide?.());
    expect(queryByTestId('tab-support')).toBeTruthy();
    spy.mockRestore();
  });
});
