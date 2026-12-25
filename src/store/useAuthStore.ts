import { create } from 'zustand';
import { api, isApiError, setAuthToken, setUnauthorizedHandler } from '@/utils/api';
import type { User } from '@/utils/api';
import { storage } from '@/utils/storage';

export const TOKEN_KEY = 'auth.token';
export const USER_KEY = 'auth.user';

const HYDRATE_TIMEOUT_MS = 8000;

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthState {
  status: AuthStatus;
  token: string | null;
  /** Null only when signed in from a stored token but offline with no cached profile. */
  user: User | null;
  /** Reads the stored token and validates it. Offline never signs the user out. */
  hydrate: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  /** Revokes the session on the server (best effort) and clears local state. */
  logout: () => Promise<void>;
  setUser: (user: User) => void;
  /** Local only: forget token and user (used on UNAUTHORIZED). */
  clearSession: () => Promise<void>;
}

const persistSession = async (token: string, user: User) => {
  await storage.setItem(TOKEN_KEY, token);
  await storage.setItem(USER_KEY, JSON.stringify(user));
};

export const useAuthStore = create<AuthState>()((set, get) => ({
  status: 'loading',
  token: null,
  user: null,

  hydrate: async () => {
    const token = await storage.getItem(TOKEN_KEY);
    if (!token) {
      set({ status: 'signedOut', token: null, user: null });
      return;
    }
    setAuthToken(token);
    try {
      const user = await api.getMe({ timeoutMs: HYDRATE_TIMEOUT_MS });
      await storage.setItem(USER_KEY, JSON.stringify(user));
      set({ status: 'signedIn', token, user });
    } catch (e) {
      if (isApiError(e) && e.code === 'UNAUTHORIZED') {
        // Visible to subscribers as "a stored session existed and was rejected" (token is cleared right after).
        set({ token });
        await get().clearSession();
        return;
      }
      // Network or server trouble: keep the session and use the cached profile.
      let cached: User | null = null;
      try {
        const raw = await storage.getItem(USER_KEY);
        cached = raw ? (JSON.parse(raw) as User) : null;
      } catch {
        cached = null;
      }
      set({ status: 'signedIn', token, user: cached });
    }
  },

  login: async (email, password) => {
    const { token, user } = await api.login({ email: email.trim(), password });
    setAuthToken(token);
    await persistSession(token, user);
    set({ status: 'signedIn', token, user });
    return user;
  },

  register: async (name, email, password) => {
    const { token, user } = await api.register({ name: name.trim(), email: email.trim(), password });
    setAuthToken(token);
    await persistSession(token, user);
    set({ status: 'signedIn', token, user });
    return user;
  },

  logout: async () => {
    try {
      if (get().token) await api.logout();
    } catch {
      /* the local session is cleared regardless */
    }
    await get().clearSession();
  },

  setUser: (user) => {
    set({ user });
    void storage.setItem(USER_KEY, JSON.stringify(user));
  },

  clearSession: async () => {
    setAuthToken(null);
    set({ status: 'signedOut', token: null, user: null });
    await storage.removeItem(TOKEN_KEY);
    await storage.removeItem(USER_KEY);
  },
}));

setUnauthorizedHandler(() => {
  void useAuthStore.getState().clearSession();
});
