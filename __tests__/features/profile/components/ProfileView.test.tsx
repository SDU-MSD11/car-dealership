import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { ApiError, api } from '@/utils/api';
import type { User } from '@/utils/api';
import { ProfileView } from '@/features/profile';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { getMe: jest.fn(), logout: jest.fn() } };
});

const mocked = api as unknown as Record<string, jest.Mock>;
const user: User = { id: 'u1', name: 'Freja Holm', email: 'freja@example.com', phone: '+45 00 00 00 00', licenceValidUntil: 2031, points: 1250 };

describe('ProfileView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ status: 'signedIn', token: 't', user });
  });

  it('shows initials, name, the info card and the action list', () => {
    const { getByText, getByRole } = render(<ProfileView />);
    expect(getByText('Profile')).toBeTruthy();
    expect(getByText('FH', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('Freja Holm')).toBeTruthy();
    expect(getByText('freja@example.com')).toBeTruthy();
    expect(getByText('+45 00 00 00 00')).toBeTruthy();
    expect(getByText('Valid until 2031')).toBeTruthy();
    fireEvent.press(getByRole('button', { name: 'Edit profile' }));
    expect(router.push).toHaveBeenCalledWith('/profile/edit');
    fireEvent.press(getByRole('button', { name: 'Rewards' }));
    expect(router.push).toHaveBeenCalledWith('/profile/rewards');
    fireEvent.press(getByRole('button', { name: 'Settings' }));
    expect(router.push).toHaveBeenCalledWith('/profile/settings');
  });

  it('shows "Not added" for a missing phone and licence', () => {
    useAuthStore.setState({ user: { ...user, phone: null, licenceValidUntil: null } });
    const { getAllByText } = render(<ProfileView />);
    expect(getAllByText('Not added')).toHaveLength(2);
  });

  it('asks for confirmation before logging out', async () => {
    mocked.logout.mockResolvedValue(undefined);
    const { getByRole, getAllByRole, getByText, queryByText } = render(<ProfileView />);
    fireEvent.press(getByRole('button', { name: 'Log out' }));
    expect(getByText('Log out?')).toBeTruthy();
    expect(useAuthStore.getState().status).toBe('signedIn');
    fireEvent.press(getByRole('button', { name: 'Cancel' }));
    expect(queryByText('Log out?')).toBeNull();
    expect(useAuthStore.getState().status).toBe('signedIn');

    fireEvent.press(getByRole('button', { name: 'Log out' }));
    await act(async () => {
      fireEvent.press(getAllByRole('button', { name: 'Log out' })[0]);
    });
    await waitFor(() => expect(useAuthStore.getState().status).toBe('signedOut'));
  });

  it('has a signed-out state with Log in, Create account and Settings', () => {
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
    const { getByText, getByRole, queryByText } = render(<ProfileView />);
    expect(getByText('You are not logged in')).toBeTruthy();
    expect(queryByText('Edit profile')).toBeNull();
    fireEvent.press(getByRole('button', { name: 'Log in' }));
    expect(router.push).toHaveBeenCalledWith('/profile/login-register?next=%2Fprofile');
    fireEvent.press(getByRole('button', { name: 'Create account' }));
    expect(router.push).toHaveBeenCalledWith('/profile/login-register?mode=register&next=%2Fprofile');
    fireEvent.press(getByRole('button', { name: 'Settings' }));
    expect(router.push).toHaveBeenCalledWith('/profile/settings');
  });

  it('tolerates a null user while signed in and can retry', async () => {
    useAuthStore.setState({ user: null });
    mocked.getMe.mockRejectedValueOnce(new ApiError('NETWORK_ERROR', 'x')).mockResolvedValueOnce(user);
    const { getByText, getByRole, findByText } = render(<ProfileView />);
    expect(getByText('Your account')).toBeTruthy();
    expect(getByText('Details unavailable')).toBeTruthy();
    expect(getByRole('button', { name: 'Rewards' })).toBeTruthy();
    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'Try again' }));
    });
    expect(await findByText(/can't reach the server/i)).toBeTruthy();
    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'Try again' }));
    });
    expect(await findByText('freja@example.com')).toBeTruthy();
    expect(useAuthStore.getState().user).toEqual(user);
  });

  it('drops the answer of a retry when another account is signed in by then', async () => {
    useAuthStore.setState({ user: null });
    let resolve: (u: typeof user) => void = () => undefined;
    mocked.getMe.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const { getByRole } = render(<ProfileView />);
    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'Try again' }));
    });
    useAuthStore.setState({ token: 'other-token', user: { ...user, id: 'u2', name: 'Someone Else' } });
    await act(async () => {
      resolve(user);
    });
    expect(useAuthStore.getState().user?.id).toBe('u2');
  });

  it('does not show the error of a retry to the next person', async () => {
    useAuthStore.setState({ user: null });
    let reject: (e: unknown) => void = () => undefined;
    mocked.getMe.mockReturnValueOnce(new Promise((_, r) => (reject = r)));
    const { getByRole, queryByText } = render(<ProfileView />);
    await act(async () => {
      fireEvent.press(getByRole('button', { name: 'Try again' }));
    });
    useAuthStore.setState({ token: 'other-token', user: null });
    await act(async () => {
      reject(new ApiError('NETWORK_ERROR', 'x'));
    });
    expect(queryByText(/can't reach the server/i)).toBeNull();
  });

  it('renders just the title while the session is loading', () => {
    useAuthStore.setState({ status: 'loading', user: null });
    const { getByText, queryByText } = render(<ProfileView />);
    expect(getByText('Profile')).toBeTruthy();
    expect(queryByText('You are not logged in')).toBeNull();
  });
});
