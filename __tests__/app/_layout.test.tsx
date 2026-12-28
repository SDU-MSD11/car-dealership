import { render, waitFor } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from '@expo-google-fonts/atkinson-hyperlegible-next';
import Layout from '@/app/_layout';
import { useAuthStore } from '@/store/useAuthStore';
import { DEFAULT_SETTINGS, usePreferencesStore } from '@/store/usePreferencesStore';

jest.mock('expo-router');
jest.mock('expo-status-bar');
jest.mock('@expo-google-fonts/atkinson-hyperlegible-next', () => ({
  useFonts: jest.fn(),
  AtkinsonHyperlegibleNext_400Regular: 'regular',
  AtkinsonHyperlegibleNext_600SemiBold: 'semibold',
  AtkinsonHyperlegibleNext_700Bold: 'bold',
}));

const hydrateAuth = jest.fn(() => Promise.resolve());
const hydratePrefs = jest.fn(() => Promise.resolve());

describe('Layout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useFonts as jest.Mock).mockReturnValue([true, null]);
    useAuthStore.setState({ status: 'signedOut', hydrate: hydrateAuth } as never);
    usePreferencesStore.setState({ settings: DEFAULT_SETTINGS, hydrated: true, hydrate: hydratePrefs } as never);
  });

  it('loads the three font weights as separate families', () => {
    render(<Layout />);
    expect(useFonts).toHaveBeenCalledWith({
      AtkinsonHyperlegibleNext_400Regular: 'regular',
      AtkinsonHyperlegibleNext_600SemiBold: 'semibold',
      AtkinsonHyperlegibleNext_700Bold: 'bold',
    });
  });

  it('hydrates the session and preferences once on mount', async () => {
    render(<Layout />);
    await waitFor(() => expect(hydrateAuth).toHaveBeenCalledTimes(1));
    expect(hydratePrefs).toHaveBeenCalledTimes(1);
  });

  it('shows the stack without native headers once everything is ready', () => {
    const { queryByTestId } = render(<Layout />);
    const screenMock = Stack.Screen as unknown as jest.Mock;
    expect(queryByTestId('splash-view')).toBeNull();
    expect(screenMock.mock.calls.map(([props]) => props.name)).toEqual(['splash', '(main)']);
    expect((Stack as unknown as jest.Mock).mock.calls[0][0].screenOptions).toEqual({ headerShown: false });
    expect(StatusBar as unknown as jest.Mock).toHaveBeenCalledWith({ style: 'dark' }, undefined);
  });

  it.each([
    ['fonts are loading', () => (useFonts as jest.Mock).mockReturnValue([false, null])],
    ['the session is loading', () => useAuthStore.setState({ status: 'loading' })],
    ['preferences are loading', () => usePreferencesStore.setState({ hydrated: false })],
  ])('shows the branded splash while %s', (_name, setup) => {
    setup();
    const { getByTestId } = render(<Layout />);
    expect(getByTestId('splash-view')).toBeTruthy();
    expect(Stack.Screen as unknown as jest.Mock).not.toHaveBeenCalled();
  });

  it('continues when the fonts fail to load', () => {
    (useFonts as jest.Mock).mockReturnValue([false, new Error('font')]);
    const { queryByTestId } = render(<Layout />);
    expect(queryByTestId('splash-view')).toBeNull();
  });
});
