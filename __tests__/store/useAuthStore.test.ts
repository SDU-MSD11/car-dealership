import * as SecureStore from 'expo-secure-store';
import { ApiError, api, getAuthToken, setAuthToken } from '@/utils/api';
import type { User } from '@/utils/api';
import { TOKEN_KEY, USER_KEY, useAuthStore } from '@/store/useAuthStore';
import { storage } from '@/utils/storage';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return {
    ...actual,
    api: {
      getMe: jest.fn(),
      login: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
    },
  };
});

const user: User = { id: '1', name: 'Freja Holm', email: 'freja@example.com', phone: null, licenceValidUntil: 2031, points: 1250 };
const mocked = api as unknown as Record<'getMe' | 'login' | 'register' | 'logout', jest.Mock>;

describe('useAuthStore', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    (SecureStore as unknown as { __reset: () => void }).__reset();
    setAuthToken(null);
    useAuthStore.setState({ status: 'loading', token: null, user: null });
  });

  it('signs out when there is no stored token', async () => {
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedOut', token: null, user: null });
    expect(mocked.getMe).not.toHaveBeenCalled();
  });

  it('restores a valid session', async () => {
    await storage.setItem(TOKEN_KEY, 'tok');
    mocked.getMe.mockResolvedValue(user);
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedIn', token: 'tok', user });
    expect(getAuthToken()).toBe('tok');
    expect(await storage.getItem(USER_KEY)).toBe(JSON.stringify(user));
  });

  it('clears the session when the token is rejected', async () => {
    await storage.setItem(TOKEN_KEY, 'tok');
    mocked.getMe.mockRejectedValue(new ApiError('UNAUTHORIZED', 'no', 401));
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState().status).toBe('signedOut');
    expect(await storage.getItem(TOKEN_KEY)).toBeNull();
    expect(getAuthToken()).toBeNull();
  });

  it('does not log out on a network failure and uses the cached profile', async () => {
    await storage.setItem(TOKEN_KEY, 'tok');
    await storage.setItem(USER_KEY, JSON.stringify(user));
    mocked.getMe.mockRejectedValue(new ApiError('NETWORK_ERROR', 'offline'));
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedIn', token: 'tok', user });
    expect(await storage.getItem(TOKEN_KEY)).toBe('tok');
  });

  it('stays signed in with no profile when offline and nothing is cached or the cache is corrupt', async () => {
    await storage.setItem(TOKEN_KEY, 'tok');
    mocked.getMe.mockRejectedValue(new Error('boom'));
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedIn', user: null });

    await storage.setItem(USER_KEY, '{not json');
    useAuthStore.setState({ status: 'loading' });
    await useAuthStore.getState().hydrate();
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedIn', user: null });
  });

  it('logs in and registers, persisting the session', async () => {
    mocked.login.mockResolvedValue({ token: 't1', user });
    await expect(useAuthStore.getState().login(' freja@example.com ', 'pw')).resolves.toEqual(user);
    expect(mocked.login).toHaveBeenCalledWith({ email: 'freja@example.com', password: 'pw' });
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedIn', token: 't1' });
    expect(await storage.getItem(TOKEN_KEY)).toBe('t1');
    expect(getAuthToken()).toBe('t1');

    mocked.register.mockResolvedValue({ token: 't2', user });
    await useAuthStore.getState().register(' Freja ', 'a@b.c', 'password1');
    expect(mocked.register).toHaveBeenCalledWith({ name: 'Freja', email: 'a@b.c', password: 'password1' });
    expect(useAuthStore.getState().token).toBe('t2');
  });

  it('propagates login errors without changing state', async () => {
    mocked.login.mockRejectedValue(new ApiError('INVALID_CREDENTIALS', 'Wrong', 401));
    await expect(useAuthStore.getState().login('a@b.c', 'x')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(useAuthStore.getState().status).toBe('loading');
  });

  it('logs out locally even if the server call fails', async () => {
    useAuthStore.setState({ status: 'signedIn', token: 't', user });
    mocked.logout.mockRejectedValue(new ApiError('NETWORK_ERROR', 'offline'));
    await useAuthStore.getState().logout();
    expect(mocked.logout).toHaveBeenCalled();
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedOut', token: null, user: null });
  });

  it('skips the server call on logout without a token', async () => {
    await useAuthStore.getState().logout();
    expect(mocked.logout).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('signedOut');
  });

  it('updates and caches the user', async () => {
    useAuthStore.getState().setUser({ ...user, name: 'New' });
    expect(useAuthStore.getState().user?.name).toBe('New');
    await Promise.resolve();
    expect(JSON.parse((await storage.getItem(USER_KEY)) as string).name).toBe('New');
  });
});
