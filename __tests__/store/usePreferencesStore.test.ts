import * as SecureStore from 'expo-secure-store';
import { api } from '@/utils/api';
import { DEFAULT_SETTINGS, GUEST_OWNER, PENDING_KEY, SETTINGS_KEY, usePreferencesStore } from '@/store/usePreferencesStore';
import { useAuthStore } from '@/store/useAuthStore';
import { storage } from '@/utils/storage';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { getSettings: jest.fn(), updateSettings: jest.fn(), getMe: jest.fn(), logout: jest.fn() } };
});

const mocked = api as unknown as Record<'getSettings' | 'updateSettings', jest.Mock>;
const flush = () => new Promise((r) => setTimeout(r, 0));
const signIn = (id = 'u1') =>
  useAuthStore.setState({ status: 'signedIn', token: `tok-${id}`, user: { id, name: 'N', email: 'n@x.dk', phone: null, licenceValidUntil: null, points: 0 } });

describe('usePreferencesStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (SecureStore as unknown as { __reset: () => void }).__reset();
    mocked.getSettings.mockResolvedValue(DEFAULT_SETTINGS);
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
    usePreferencesStore.setState({ settings: DEFAULT_SETTINGS, hydrated: false, pending: null, pendingLoaded: false });
  });

  it('hydrates from local storage, merging with defaults', async () => {
    await storage.setItem(SETTINGS_KEY, JSON.stringify({ textSize: 'large' }));
    await usePreferencesStore.getState().hydrate();
    expect(usePreferencesStore.getState()).toMatchObject({ hydrated: true, settings: { ...DEFAULT_SETTINGS, textSize: 'large' } });
  });

  it('keeps defaults when storage is empty or corrupt', async () => {
    await usePreferencesStore.getState().hydrate();
    expect(usePreferencesStore.getState().settings).toEqual(DEFAULT_SETTINGS);
    await storage.setItem(SETTINGS_KEY, '{bad');
    await usePreferencesStore.getState().hydrate();
    expect(usePreferencesStore.getState()).toMatchObject({ hydrated: true, settings: DEFAULT_SETTINGS });
  });

  it('persists locally only while signed out', async () => {
    await usePreferencesStore.getState().update({ highContrast: true });
    expect(usePreferencesStore.getState().settings.highContrast).toBe(true);
    expect(JSON.parse((await storage.getItem(SETTINGS_KEY)) as string).highContrast).toBe(true);
    expect(mocked.updateSettings).not.toHaveBeenCalled();
  });

  it('syncs to the API when signed in and adopts the server answer', async () => {
    signIn();
    await flush();
    mocked.updateSettings.mockResolvedValue({ ...DEFAULT_SETTINGS, textSize: 'extraLarge' });
    await usePreferencesStore.getState().update({ textSize: 'extraLarge' });
    expect(mocked.updateSettings).toHaveBeenCalledWith({ textSize: 'extraLarge' });
    expect(usePreferencesStore.getState().settings.textSize).toBe('extraLarge');
  });

  it('keeps the local value when the API call fails', async () => {
    signIn();
    await flush();
    mocked.updateSettings.mockRejectedValue(new Error('offline'));
    await usePreferencesStore.getState().update({ offers: true });
    expect(usePreferencesStore.getState().settings.offers).toBe(true);
  });

  it('pulls server settings after signing in', async () => {
    mocked.getSettings.mockResolvedValue({ ...DEFAULT_SETTINGS, highContrast: true });
    signIn();
    await flush();
    expect(mocked.getSettings).toHaveBeenCalled();
    expect(usePreferencesStore.getState().settings.highContrast).toBe(true);
  });

  it('ignores a failing server sync', async () => {
    mocked.getSettings.mockRejectedValue(new Error('offline'));
    await usePreferencesStore.getState().syncFromServer();
    expect(usePreferencesStore.getState().settings).toEqual(DEFAULT_SETTINGS);
  });

  describe('settings changed while signed out', () => {
    const signOut = () => useAuthStore.setState({ status: 'signedOut', token: null, user: null });

    it('keeps explicit signed-out changes at login, sends them to the account and takes server values for the rest', async () => {
      await usePreferencesStore.getState().update({ offers: true });
      mocked.updateSettings.mockImplementation(async (p) => ({ ...DEFAULT_SETTINGS, textSize: 'large', ...p }));
      // The server keeps what was just sent.
      mocked.getSettings.mockResolvedValue({ ...DEFAULT_SETTINGS, textSize: 'large', offers: true, highContrast: true });
      signIn('u1');
      await flush();
      await flush();
      expect(mocked.updateSettings).toHaveBeenCalledWith({ offers: true });
      expect(usePreferencesStore.getState().settings).toMatchObject({ offers: true, textSize: 'large', highContrast: true });
      expect(usePreferencesStore.getState().pending).toBeNull();
    });

    it('survives a restart before signing in', async () => {
      await usePreferencesStore.getState().update({ textSize: 'extraLarge' });
      expect(JSON.parse((await storage.getItem(PENDING_KEY)) as string)).toEqual({ owner: GUEST_OWNER, patch: { textSize: 'extraLarge' } });
      usePreferencesStore.setState({ settings: DEFAULT_SETTINGS, hydrated: false, pending: null, pendingLoaded: false });
      await usePreferencesStore.getState().hydrate();
      mocked.updateSettings.mockImplementation(async (p) => ({ ...DEFAULT_SETTINGS, ...p }));
      mocked.getSettings.mockResolvedValue({ ...DEFAULT_SETTINGS, textSize: 'extraLarge' });
      signIn('u1');
      await flush();
      await flush();
      expect(mocked.updateSettings).toHaveBeenCalledWith({ textSize: 'extraLarge' });
      expect(usePreferencesStore.getState().settings.textSize).toBe('extraLarge');
    });

    it('also keeps them for a direct registration-style sign in with several changes', async () => {
      await usePreferencesStore.getState().update({ highContrast: true });
      await usePreferencesStore.getState().update({ returnReminders: false });
      mocked.updateSettings.mockImplementation(async (p) => ({ ...DEFAULT_SETTINGS, ...p }));
      signIn('u9');
      await flush();
      await flush();
      expect(mocked.updateSettings).toHaveBeenCalledWith({ highContrast: true, returnReminders: false });
    });

    it('resets account keys at logout but keeps device keys, and does not count them as signed-out changes', async () => {
      mocked.updateSettings.mockImplementation(async (p) => ({ ...DEFAULT_SETTINGS, ...p }));
      mocked.getSettings.mockResolvedValue({ ...DEFAULT_SETTINGS, offers: true, returnReminders: false, textSize: 'large', highContrast: true });
      signIn('u1');
      await flush();
      await flush();
      expect(usePreferencesStore.getState().settings).toMatchObject({ offers: true, returnReminders: false });
      signOut();
      await flush();
      expect(usePreferencesStore.getState().settings).toEqual({ ...DEFAULT_SETTINGS, textSize: 'large', highContrast: true });
      expect(JSON.parse((await storage.getItem(SETTINGS_KEY)) as string)).toMatchObject({ offers: false, returnReminders: true, textSize: 'large' });
      expect(usePreferencesStore.getState().pending).toBeNull();

      // The next account does not receive them as if they were its own choices.
      mocked.updateSettings.mockClear();
      mocked.getSettings.mockResolvedValue(DEFAULT_SETTINGS);
      signIn('u2');
      await flush();
      await flush();
      expect(mocked.updateSettings).not.toHaveBeenCalled();
      expect(usePreferencesStore.getState().settings.textSize).toBe('normal');
    });

    it('resets account keys on a direct account switch', async () => {
      mocked.getSettings.mockResolvedValue({ ...DEFAULT_SETTINGS, offers: true });
      signIn('u1');
      await flush();
      await flush();
      expect(usePreferencesStore.getState().settings.offers).toBe(true);
      mocked.getSettings.mockRejectedValue(new Error('offline'));
      signIn('u2');
      await flush();
      await flush();
      expect(usePreferencesStore.getState().settings.offers).toBe(false);
    });
  });

  describe('races at sign-in, start-up and hydrate', () => {
    const deferred = <T,>() => {
      let resolve!: (v: T) => void;
      const promise = new Promise<T>((res) => (resolve = res));
      return { promise, resolve };
    };

    it('(a) flushes again for the new account instead of settling for the previous account\'s flush', async () => {
      signIn('u1');
      await flush();
      mocked.updateSettings.mockRejectedValueOnce(new Error('offline'));
      await usePreferencesStore.getState().update({ offers: true }); // u1 has an unsynced change
      const hold = deferred<typeof DEFAULT_SETTINGS>();
      mocked.updateSettings.mockReturnValueOnce(hold.promise);
      const first = usePreferencesStore.getState().syncFromServer(); // u1's flush is now in flight
      await flush();
      // u2 signs in directly and chose a setting right away
      useAuthStore.setState({ status: 'signedIn', token: 'tok-u2', user: { id: 'u2', name: 'N', email: 'n@x.dk', phone: null, licenceValidUntil: null, points: 0 } });
      mocked.updateSettings.mockImplementation(async (p) => ({ ...DEFAULT_SETTINGS, ...p }));
      const second = usePreferencesStore.getState().update({ highContrast: true }); // waits for u1's run, then flushes for u2
      await flush();
      hold.resolve({ ...DEFAULT_SETTINGS, offers: true });
      await first;
      await second;
      await flush();
      await flush();
      expect(mocked.updateSettings).toHaveBeenLastCalledWith({ highContrast: true });
      expect(usePreferencesStore.getState().pending).toBeNull();
    });

    it('(b) update() uses the owner after its await: a change made as u1 who signs out meanwhile is not filed under u1', async () => {
      signIn('u1');
      await flush();
      usePreferencesStore.setState({ pendingLoaded: false, pending: null }); // the pending changes must be read again
      const done = usePreferencesStore.getState().update({ highContrast: true }); // starts as u1, then waits for storage
      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
      await done;
      expect(usePreferencesStore.getState().pending).toEqual({ owner: GUEST_OWNER, patch: { highContrast: true } });
      expect(mocked.updateSettings).not.toHaveBeenCalled();
    });

    it('(c) hydrate keeps a setting that changed while it was reading storage', async () => {
      await storage.setItem(SETTINGS_KEY, JSON.stringify({ textSize: 'large', offers: false }));
      const read = jest.spyOn(storage, 'getItem');
      const gate = deferred<string | null>();
      read.mockImplementationOnce(() => gate.promise);
      const hydrating = usePreferencesStore.getState().hydrate();
      await usePreferencesStore.getState().update({ offers: true });
      gate.resolve(JSON.stringify({ textSize: 'large', offers: false }));
      await hydrating;
      read.mockRestore();
      expect(usePreferencesStore.getState().settings).toMatchObject({ offers: true, textSize: 'large' });
    });

    it('(d) resets returnReminders and offers when a stored session is rejected at start-up, keeps device keys', async () => {
      useAuthStore.setState({ status: 'loading', token: null, user: null });
      usePreferencesStore.setState({ settings: { ...DEFAULT_SETTINGS, offers: true, returnReminders: false, textSize: 'large' } });
      useAuthStore.setState({ token: 'stored' }); // hydrate found a stored token ...
      useAuthStore.setState({ status: 'signedOut', token: null }); // ... and the server rejected it
      await flush();
      expect(usePreferencesStore.getState().settings).toMatchObject({ offers: false, returnReminders: true, textSize: 'large' });
    });

    it('(d) does not reset a guest\'s own choices at a normal start without a stored session', async () => {
      useAuthStore.setState({ status: 'loading', token: null, user: null });
      usePreferencesStore.setState({ settings: { ...DEFAULT_SETTINGS, offers: true } });
      useAuthStore.setState({ status: 'signedOut', token: null });
      await flush();
      expect(usePreferencesStore.getState().settings.offers).toBe(true);
    });
  });

  describe('ordering and retries', () => {
    const deferred = <T,>() => {
      let resolve!: (v: T) => void;
      let reject!: (e: unknown) => void;
      const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };

    it('lets the latest local choice win when responses arrive out of order', async () => {
      signIn();
      await flush();
      const first = deferred<typeof DEFAULT_SETTINGS>();
      const second = deferred<typeof DEFAULT_SETTINGS>();
      mocked.updateSettings.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

      const a = usePreferencesStore.getState().update({ textSize: 'large' });
      await flush(); // the first request is now in flight
      const b = usePreferencesStore.getState().update({ textSize: 'extraLarge' });
      await flush();
      // Requests are serialised: the second is only sent after the first answered.
      expect(mocked.updateSettings).toHaveBeenCalledTimes(1);
      first.resolve({ ...DEFAULT_SETTINGS, textSize: 'large' });
      await flush();
      expect(usePreferencesStore.getState().settings.textSize).toBe('extraLarge');
      expect(mocked.updateSettings).toHaveBeenCalledTimes(2);
      expect(mocked.updateSettings).toHaveBeenLastCalledWith({ textSize: 'extraLarge' });
      second.resolve({ ...DEFAULT_SETTINGS, textSize: 'extraLarge' });
      await Promise.all([a, b]);
      expect(usePreferencesStore.getState().settings.textSize).toBe('extraLarge');
      expect(usePreferencesStore.getState().pending).toBeNull();
    });

    it('sends only the patched keys, merged with earlier unsynced ones', async () => {
      signIn();
      await flush();
      mocked.updateSettings.mockRejectedValueOnce(new Error('offline'));
      await usePreferencesStore.getState().update({ offers: true });
      mocked.updateSettings.mockImplementation(async (p) => ({ ...DEFAULT_SETTINGS, ...p }));
      await usePreferencesStore.getState().update({ highContrast: true });
      expect(mocked.updateSettings).toHaveBeenLastCalledWith({ offers: true, highContrast: true });
      expect(usePreferencesStore.getState().pending).toBeNull();
      expect(await storage.getItem(PENDING_KEY)).toBeNull();
    });

    it('resends a failed change on the next sign in', async () => {
      signIn();
      await flush();
      mocked.updateSettings.mockRejectedValueOnce(new Error('offline'));
      await usePreferencesStore.getState().update({ offers: true });
      expect(JSON.parse((await storage.getItem(PENDING_KEY)) as string)).toEqual({ owner: 'u1', patch: { offers: true } });

      mocked.updateSettings.mockImplementation(async (p) => ({ ...DEFAULT_SETTINGS, ...p }));
      mocked.getSettings.mockResolvedValue({ ...DEFAULT_SETTINGS, offers: true });
      await usePreferencesStore.getState().syncFromServer();
      expect(mocked.updateSettings).toHaveBeenLastCalledWith({ offers: true });
      expect(usePreferencesStore.getState().settings.offers).toBe(true);
    });

    it('keeps unsynced values over a stale server answer when pulling', async () => {
      signIn();
      await flush();
      mocked.updateSettings.mockRejectedValue(new Error('offline'));
      await usePreferencesStore.getState().update({ offers: true });
      mocked.getSettings.mockResolvedValue({ ...DEFAULT_SETTINGS, offers: false, highContrast: true });
      await usePreferencesStore.getState().syncFromServer();
      expect(usePreferencesStore.getState().settings).toMatchObject({ offers: true, highContrast: true });
    });

    it('retries unsynced keys after a restart (hydrate while signed in)', async () => {
      await storage.setItem(PENDING_KEY, JSON.stringify({ owner: 'u1', patch: { textSize: 'large' } }));
      signIn();
      await flush();
      mocked.updateSettings.mockImplementation(async (p) => ({ ...DEFAULT_SETTINGS, ...p }));
      await usePreferencesStore.getState().hydrate();
      await flush();
      expect(mocked.updateSettings).toHaveBeenCalledWith({ textSize: 'large' });
    });

    it('never sends one account\'s unsynced settings to another account', async () => {
      signIn('u1');
      await flush();
      mocked.updateSettings.mockRejectedValueOnce(new Error('offline'));
      await usePreferencesStore.getState().update({ offers: true });
      mocked.updateSettings.mockClear();

      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
      signIn('u2');
      await flush();
      await flush();
      expect(mocked.updateSettings).not.toHaveBeenCalled();
      expect(usePreferencesStore.getState().pending).toBeNull();
      expect(usePreferencesStore.getState().settings.offers).toBe(false);
    });

    it('does not apply a server answer for a user who signed out meanwhile', async () => {
      signIn('u1');
      await flush();
      const pending = deferred<typeof DEFAULT_SETTINGS>();
      mocked.updateSettings.mockReturnValueOnce(pending.promise);
      const done = usePreferencesStore.getState().update({ textSize: 'large' });
      await flush();
      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
      pending.resolve({ ...DEFAULT_SETTINGS, textSize: 'large', highContrast: true });
      await done;
      expect(usePreferencesStore.getState().settings.highContrast).toBe(false);
    });

    it('keeps changes in memory only, never persisting the session token, when the user id is unknown', async () => {
      useAuthStore.setState({ status: 'signedIn', token: 'secret-token', user: null });
      await flush();
      mocked.updateSettings.mockRejectedValue(new Error('offline'));
      await usePreferencesStore.getState().update({ offers: true });
      expect(usePreferencesStore.getState().pending?.patch).toEqual({ offers: true });
      expect(await storage.getItem(PENDING_KEY)).toBeNull();
      expect(JSON.stringify(usePreferencesStore.getState().pending)).not.toContain('secret-token');

      // A different account signing in later never receives it.
      mocked.updateSettings.mockClear();
      mocked.updateSettings.mockResolvedValue(DEFAULT_SETTINGS);
      useAuthStore.setState({ status: 'signedOut', token: null, user: null });
      signIn('u2');
      await flush();
      await flush();
      expect(mocked.updateSettings).not.toHaveBeenCalled();
    });
  });
});
