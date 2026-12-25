import { render } from '@testing-library/react-native';
import { Tabs } from 'expo-router';
import MainLayout from '@/app/(main)/_layout';
import { TabBar } from '@/components/layout/TabBar';

jest.mock('expo-router');

describe('MainLayout', () => {
  beforeEach(() => jest.clearAllMocks());

  it('registers the four tab groups in order, titled for the tab bar', () => {
    render(<MainLayout />);

    const calls = (Tabs.Screen as unknown as jest.Mock).mock.calls.map(([args]) => args);
    expect(calls.map((args) => args.name)).toEqual(['(home)', '(booking)', '(profile)', 'support']);
    expect(calls.map((args) => args.options.title)).toEqual(['Home', 'Booking', 'Profile', 'Support']);
  });

  it('uses the custom TabBar and no native headers', () => {
    render(<MainLayout />);

    const props = (Tabs as unknown as jest.Mock).mock.calls[0][0];
    expect(props.screenOptions).toEqual({ headerShown: false });
    const bar = props.tabBar({ state: { routes: [], index: 0 } });
    expect(bar.type).toBe(TabBar);
  });
});
