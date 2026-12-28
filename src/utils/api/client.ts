import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type { ApiErrorCode } from './types';

export const DEFAULT_TIMEOUT_MS = 15000;
const API_PORT = 4000;

/** Error thrown by every API call. `code` is the contract code, or NETWORK_ERROR for no response. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly fields?: Record<string, string>;

  constructor(code: ApiErrorCode, message: string, status = 0, fields?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.fields = fields;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

const isProductionBuild = (): boolean =>
  typeof __DEV__ !== 'undefined' ? !__DEV__ : process.env.NODE_ENV === 'production';

/**
 * Resolve the API base URL: EXPO_PUBLIC_API_URL, then (development only) the Expo dev host on :4000,
 * then emulator/localhost. Production builds must set the variable, because the development fallbacks are
 * plain http, which iOS and Android block.
 */
export function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');

  if (isProductionBuild()) {
    throw new ApiError(
      'INTERNAL',
      'This build has no server address. Set EXPO_PUBLIC_API_URL (https) when building the app.',
    );
  }

  const hostUri =
    (Constants as { expoConfig?: { hostUri?: string } }).expoConfig?.hostUri ??
    (Constants as { expoGoConfig?: { debuggerHost?: string } }).expoGoConfig?.debuggerHost;
  const host = hostUri?.split(':')[0];
  if (host) return `http://${host}:${API_PORT}/api`;

  const fallback = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
  return `http://${fallback}:${API_PORT}/api`;
}

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};
export const getAuthToken = () => authToken;
/** The auth store registers a callback that clears the session on UNAUTHORIZED. */
export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  unauthorizedHandler = handler;
};

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Send the bearer token (default true when a token exists). */
  auth?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

const buildQuery = (query?: RequestOptions['query']) => {
  if (!query) return '';
  const parts: string[] = [];
  Object.entries(query).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  });
  return parts.length ? `?${parts.join('&')}` : '';
};

/** Low level request. Resolves with the parsed JSON body (undefined for 204). */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = true, timeoutMs = DEFAULT_TIMEOUT_MS, signal } = options;
  const baseUrl = resolveBaseUrl();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  // Captured per request: a late 401 for an old token must not sign out a newer session.
  const sentToken = auth ? authToken : null;
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onCallerAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onCallerAbort, { once: true });
  }

  const networkError = (e: unknown) =>
    new ApiError(
      'NETWORK_ERROR',
      timedOut
        ? 'The request timed out. Check your connection.'
        : (e as { name?: string })?.name === 'AbortError'
          ? 'The request was cancelled.'
          : 'Could not reach the server. Check your connection.',
    );

  // The timer covers the headers AND the body: a server that stalls while sending must not hang the app.
  let response: Response;
  let text = '';
  try {
    response = await fetch(`${baseUrl}${path}${buildQuery(query)}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (response.status !== 204) text = await response.text();
  } catch (e) {
    throw networkError(e);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onCallerAbort);
  }

  if (response.status === 204) return undefined as T;

  let payload: unknown = undefined;
  try {
    payload = text ? JSON.parse(text) : undefined;
  } catch {
    payload = undefined;
  }

  if (!response.ok) {
    const err = (payload as { error?: { code?: string; message?: string; fields?: Record<string, string> } } | undefined)
      ?.error;
    const error = new ApiError(
      (err?.code as ApiErrorCode) ?? 'INTERNAL',
      err?.message ?? `Request failed (${response.status})`,
      response.status,
      err?.fields,
    );
    if (error.code === 'UNAUTHORIZED' && sentToken && sentToken === authToken) {
      unauthorizedHandler?.();
    }
    throw error;
  }
  // A 2xx answer that is not a JSON object (a proxy's HTML page, a cut-off or empty body) is not a result the app can use.
  // Endpoints without content answer 204, which returned above.
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    throw new ApiError('BAD_RESPONSE', 'The server sent an answer the app could not read. Try again.', response.status);
  }
  return payload as T;
}
