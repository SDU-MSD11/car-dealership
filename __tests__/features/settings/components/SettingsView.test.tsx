import { act, fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import { SettingsView } from '@/features/settings';
import { useAuthStore } from '@/store/useAuthStore';
import { DEFAULT_SETTINGS, usePreferencesStore } from '@/store/usePreferencesStore';
import { api } from '@/utils/api';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { updateSettings: jest.fn(), deleteMe: jest.fn() } };
});
jest.mock('@/features/payments', () => ({
  PaymentCardManager: () => {
    const { Text } = require('react-native');
    return <Text>CARD MANAGER</Text>;
  },
}));

const tap = (el: Parameters<typeof fireEvent.press>[0]) =>
  act(async () => {
    fireEvent.press(el);
  });

const mocked = api as unknown as Record<string, jest.Mock>;

describe('SettingsView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (router.canGoBack as jest.Mock).mockReturnValue(true);
    mocked.updateSettings.mockImplementation(async (patch) => ({ ...DEFAULT_SETTINGS, ...patch }));
    usePreferencesStore.setState({ settings: DEFAULT_SETTINGS, hydrated: true });
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
  });

  it('has the five sections, with Notifications and Display open', () => {
    const { getByRole, getByLabelText, queryByLabelText } = render(<SettingsView />);
    for (const title of ['Notifications', 'Display', 'Language', 'Payment cards', 'Privacy']) {
      expect(getByRole('button', { name: title })).toBeTruthy();
    }
    expect(getByRole('button', { name: 'Notifications' }).props.accessibilityState.expanded).toBe(true);
    expect(getByRole('button', { name: 'Display' }).props.accessibilityState.expanded).toBe(true);
    expect(getByLabelText('Return reminders')).toBeTruthy();
    expect(queryByLabelText('CARD MANAGER')).toBeNull();
  });

  it('toggles return reminders and offers immediately', async () => {
    const { getByRole } = render(<SettingsView />);
    await tap(getByRole('switch', { name: 'Return reminders' }));
    expect(usePreferencesStore.getState().settings.returnReminders).toBe(false);
    await tap(getByRole('switch', { name: 'Offers' }));
    expect(usePreferencesStore.getState().settings.offers).toBe(true);
  });

  it('applies text size immediately and shows its name', async () => {
    const { getByTestId, getByText, queryByText } = render(<SettingsView />);
    expect(getByText('Normal', { exact: true })).toBeTruthy();
    await tap(getByTestId('segment-extraLarge'));
    expect(usePreferencesStore.getState().settings.textSize).toBe('extraLarge');
    expect(getByText('Extra large')).toBeTruthy();
    await tap(getByTestId('segment-large'));
    expect(usePreferencesStore.getState().settings.textSize).toBe('large');
    expect(queryByText('Extra large')).toBeNull();
  });

  it('applies high contrast immediately', async () => {
    const { getByRole } = render(<SettingsView />);
    await tap(getByRole('checkbox', { name: 'High contrast' }));
    expect(usePreferencesStore.getState().settings.highContrast).toBe(true);
    await tap(getByRole('checkbox', { name: 'High contrast' }));
    expect(usePreferencesStore.getState().settings.highContrast).toBe(false);
  });

  it('offers only English and says so', () => {
    const { getByRole, getByText } = render(<SettingsView />);
    fireEvent.press(getByRole('button', { name: 'Language' }));
    expect(getByText('English')).toBeTruthy();
    expect(getByText('English is the only language available for now.')).toBeTruthy();
  });

  it('embeds the payment card manager when signed in', () => {
    const { getByRole, getByText } = render(<SettingsView />);
    fireEvent.press(getByRole('button', { name: 'Payment cards' }));
    expect(getByText('CARD MANAGER')).toBeTruthy();
  });

  it('explains what is stored in plain words and offers account deletion', () => {
    const { getByRole, getByText } = render(<SettingsView />);
    fireEvent.press(getByRole('button', { name: 'Privacy' }));
    expect(getByText(/We store your name, email/)).toBeTruthy();
    expect(getByText(/never store full card numbers/)).toBeTruthy();
    fireEvent.press(getByRole('button', { name: 'Delete account' }));
    expect(getByText('Delete account?')).toBeTruthy();
  });

  it('after deleting the account leaves the screen', async () => {
    mocked.deleteMe.mockResolvedValue(undefined);
    const { getByRole, getByLabelText, getAllByRole } = render(<SettingsView />);
    fireEvent.press(getByRole('button', { name: 'Privacy' }));
    fireEvent.press(getByRole('button', { name: 'Delete account' }));
    fireEvent.changeText(getByLabelText('Password'), 'secret-pass');
    fireEvent.press(getByRole('checkbox', { name: 'I understand this cannot be undone' }));
    await act(async () => {
      fireEvent.press(getAllByRole('button', { name: 'Delete account' }).at(-1)!);
    });
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  describe('signed out', () => {
    beforeEach(() => useAuthStore.setState({ status: 'signedOut', token: null, user: null }));

    it('still lets Display settings work without calling the API', async () => {
      const { getByRole, getByTestId } = render(<SettingsView />);
      await tap(getByTestId('segment-large'));
      await tap(getByRole('checkbox', { name: 'High contrast' }));
      expect(usePreferencesStore.getState().settings).toMatchObject({ textSize: 'large', highContrast: true });
      expect(mocked.updateSettings).not.toHaveBeenCalled();
    });

    it('asks to log in for cards and hides account deletion', () => {
      const { getByRole, getByText, queryByRole } = render(<SettingsView />);
      fireEvent.press(getByRole('button', { name: 'Payment cards' }));
      fireEvent.press(getByRole('button', { name: 'Privacy' }));
      expect(getByText('Log in to add and manage your payment cards.')).toBeTruthy();
      expect(queryByRole('button', { name: 'Delete account' })).toBeNull();
      fireEvent.press(getByRole('link', { name: 'Log in' }));
      expect(router.push).toHaveBeenCalledWith('/profile/login-register?next=%2Fprofile%2Fsettings');
    });
  });

  it('Back to Profile goes back', () => {
    const { getByRole } = render(<SettingsView />);
    fireEvent.press(getByRole('button', { name: 'Back to Profile' }));
    expect(router.back).toHaveBeenCalled();
  });
});
