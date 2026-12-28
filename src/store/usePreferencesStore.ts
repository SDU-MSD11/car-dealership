import { create } from 'zustand';
import { api } from '@/utils/api';
import type { Settings } from '@/utils/api';
import { storage } from '@/utils/storage';
import { useAuthStore } from '@/store/useAuthStore';

export const SETTINGS_KEY = 'preferences.settings';

export const DEFAULT_SETTINGS: Settings = {
  returnReminders: true,
  offers: false,
  textSize: 'normal',
  highContrast: false,
  language: 'en',
};

/** Settings changed locally that the server has not confirmed yet, tied to the account they belong to. */
interface PendingSync {
  owner: string;
  patch: Partial<Settings>;
}

interface PreferencesState {
  settings: Settings;
  /** True once local storage has been read. */
  hydrated: boolean;
  /** Unsynced local changes (never sent to another account). */
  pending: PendingSync | null;
  pendingLoaded: boolean;
  /** Load local settings (call once at start-up) and retry unsynced ones when signed in. */
  hydrate: () => Promise<void>;
  /** Optimistic update, persisted locally and synced to the API when signed in. The latest local choice wins. */
  update: (patch: Partial<Settings>) => Promise<void>;
  /** Send unsynced changes, then pull server settings (runs automatically after sign in). */
  syncFromServer: () => Promise<void>;
}

export const PENDING_KEY = 'preferences.pending';

const persist = (settings: Settings) => storage.setItem(SETTINGS_KEY, JSON.stringify(settings));

const SESSION_PREFIX = 'session:';
/** Owner of settings the user explicitly changed while signed out; adopted by the next account that signs in. */
export const GUEST_OWNER = 'guest:signed-out';
/** Account-bound keys: reset when an account ends, so one account's values never reach the next. */
const ACCOUNT_KEYS = ['returnReminders', 'offers'] as const;
/** Bumped on every sign in; identifies the account only for the current session when the user id is unknown. */
let sessionNo = 0;

/**
 * Identity of the signed-in account, or null when signed out. When the profile is not known (offline with no
 * cached user) the owner is a per-session marker that is never persisted, so changes stay in memory only.
 */
const currentOwner = (): string | null => {
  const auth = useAuthStore.getState();
  if (auth.status !== 'signedIn') return null;
  return auth.user?.id ?? `${SESSION_PREFIX}${sessionNo}`;
};

const parsePending = (raw: string | null): PendingSync | null => {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as PendingSync;
    if (typeof value?.owner === 'string' && !value.owner.startsWith(SESSION_PREFIX) && value.patch && typeof value.patch === 'object') return value;
  } catch {
    /* ignore corrupt data */
  }
  return null;
};

const savePending = (pending: PendingSync | null) =>
  pending && !pending.owner.startsWith(SESSION_PREFIX) && Object.keys(pending.patch).length
    ? storage.setItem(PENDING_KEY, JSON.stringify(pending))
    : storage.removeItem(PENDING_KEY);

export const usePreferencesStore = create<PreferencesState>()((set, get) => {
  let flushing: Promise<void> | null = null;
  /** The account the running flush belongs to. */
  let flushingFor: string | null = null;

  const setPending = (pending: PendingSync | null) => {
    set({ pending });
    void savePending(pending);
  };

  const ensurePendingLoaded = async () => {
    if (get().pendingLoaded) return;
    let loaded: PendingSync | null = null;
    try {
      loaded = parsePending(await storage.getItem(PENDING_KEY));
    } catch {
      loaded = null;
    }
    // A change made while we were reading wins over what was stored.
    if (!get().pendingLoaded) set({ pending: get().pending ?? loaded, pendingLoaded: true });
  };

  /** Sends the pending keys one request at a time. A failed request leaves them for the next attempt. */
  const flush = async (): Promise<void> => {
    // A flush that is still running for the previous account must finish, but never stands in for the new one.
    while (flushing && flushingFor !== currentOwner()) await flushing.catch(() => undefined);
    if (flushing) return flushing;
    flushingFor = currentOwner();
    flushing = (async () => {
      try {
        await ensurePendingLoaded();
        for (;;) {
          const owner = currentOwner();
          const pending = get().pending;
          if (!owner || !pending) return;
          if (pending.owner === GUEST_OWNER) {
            // Changes made while signed out belong to whoever signs in next (a real account, not an unknown one).
            if (owner.startsWith(SESSION_PREFIX)) return;
            setPending({ owner, patch: pending.patch });
            continue;
          }
          if (pending.owner !== owner) {
            // Never send one account's unsynced settings to another account.
            setPending(null);
            return;
          }
          const sent = { ...pending.patch };
          if (!Object.keys(sent).length) return;
          let server: Settings;
          try {
            server = await api.updateSettings(sent);
          } catch {
            return; // retried on the next update, hydrate or sign-in
          }
          if (currentOwner() !== owner) return;
          const latest = get().pending;
          const remaining: Partial<Settings> = { ...(latest?.owner === owner ? latest.patch : {}) };
          (Object.keys(sent) as (keyof Settings)[]).forEach((key) => {
            if (remaining[key] === sent[key]) delete remaining[key];
          });
          setPending(Object.keys(remaining).length ? { owner, patch: remaining } : null);
          // Adopt the server's values except for keys the user changed again meanwhile.
          const merged = { ...get().settings, ...server, ...remaining };
          set({ settings: merged });
          await persist(merged);
          if (!Object.keys(remaining).length) return;
        }
      } finally {
        flushing = null;
        flushingFor = null;
      }
    })();
    return flushing;
  };

  return {
    settings: DEFAULT_SETTINGS,
    hydrated: false,
    pending: null,
    pendingLoaded: false,

    hydrate: async () => {
      const before = get().settings;
      try {
        const raw = await storage.getItem(SETTINGS_KEY);
        if (raw) {
          const stored = JSON.parse(raw) as Partial<Settings>;
          // Keys changed or synced while the storage was being read are newer than what was stored.
          const now = get().settings;
          const newer: Partial<Settings> = {};
          (Object.keys(now) as (keyof Settings)[]).forEach((key) => {
            if (now[key] !== before[key]) (newer as Record<string, unknown>)[key] = now[key];
          });
          set({ settings: { ...DEFAULT_SETTINGS, ...stored, ...newer } });
        }
      } catch {
        /* keep defaults */
      }
      set({ pendingLoaded: false });
      await ensurePendingLoaded();
      set({ hydrated: true });
      if (currentOwner()) void flush();
    },

    update: async (patch) => {
      const next = { ...get().settings, ...patch };
      set({ settings: next });
      await ensurePendingLoaded();
      // Re-read after the await: the user may have signed in or out while the pending changes were loading.
      const owner = currentOwner();
      const existing = get().pending;
      if (owner) {
        const adopt = existing?.owner === owner || (existing?.owner === GUEST_OWNER && !owner.startsWith(SESSION_PREFIX));
        setPending({ owner, patch: { ...(adopt ? existing!.patch : {}), ...patch } });
      } else {
        // Signed out: remember exactly which keys the user chose, so login does not overwrite them.
        setPending({ owner: GUEST_OWNER, patch: { ...(existing?.owner === GUEST_OWNER ? existing.patch : {}), ...patch } });
      }
      await persist(get().settings);
      if (owner) await flush();
    },

    syncFromServer: async () => {
      const owner = currentOwner();
      if (!owner) return;
      await flush(); // flushes for the current owner, not for a previous account's run
      if (currentOwner() !== owner) return;
      try {
        const server = await api.getSettings();
        if (currentOwner() !== owner) return;
        const pending = get().pending;
        const merged = { ...DEFAULT_SETTINGS, ...server, ...(pending?.owner === owner ? pending.patch : {}) };
        set({ settings: merged });
        await persist(merged);
      } catch {
        /* offline: keep local settings */
      }
    },
  };
});

/** Back to defaults for the keys that belong to an account; text size, contrast and language stay on the device. */
const resetAccountKeys = () => {
  const next = { ...usePreferencesStore.getState().settings };
  ACCOUNT_KEYS.forEach((key) => {
    (next as Record<string, unknown>)[key] = DEFAULT_SETTINGS[key];
  });
  usePreferencesStore.setState({ settings: next });
  void persist(next);
};

let lastStatus = useAuthStore.getState().status;
let lastUserId = useAuthStore.getState().user?.id ?? null;
useAuthStore.subscribe((state, prev) => {
  const wasSignedIn = lastStatus === 'signedIn';
  // A session that was stored on the device was rejected at start-up (loading -> signedOut with a token): same as logout.
  const rejected = lastStatus === 'loading' && state.status === 'signedOut' && !!prev.token;
  const id = state.user?.id ?? null;
  const switched = wasSignedIn && state.status === 'signedIn' && !!lastUserId && !!id && lastUserId !== id;
  const ended = wasSignedIn && state.status !== 'signedIn';
  lastStatus = state.status;
  lastUserId = id;
  if (ended || switched || rejected) resetAccountKeys();
  if (state.status === 'signedIn' && (!wasSignedIn || switched)) {
    sessionNo += 1;
    void usePreferencesStore.getState().syncFromServer();
  }
});
