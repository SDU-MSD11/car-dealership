import { Platform } from 'react-native';
import Constants from 'expo-constants';
import {
  ApiError,
  getAuthToken,
  isApiError,
  request,
  resolveBaseUrl,
  setAuthToken,
  setUnauthorizedHandler,
} from '@/utils/api';

const json = (status: number, body?: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => (body === undefined ? '' : JSON.stringify(body)),
});

describe('resolveBaseUrl', () => {
  const originalEnv = process.env.EXPO_PUBLIC_API_URL;
  const originalOs = Platform.OS;
  const config = Constants as unknown as { expoConfig: { hostUri?: string } };

  afterEach(() => {
    process.env.EXPO_PUBLIC_API_URL = originalEnv;
    if (originalEnv === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    Platform.OS = originalOs;
    config.expoConfig.hostUri = undefined;
  });

  it('prefers EXPO_PUBLIC_API_URL and trims trailing slashes', () => {
    process.env.EXPO_PUBLIC_API_URL = 'https://api.example.com/api//';
    expect(resolveBaseUrl()).toBe('https://api.example.com/api');
  });

  it('uses the Expo dev host on port 4000', () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    config.expoConfig.hostUri = '192.168.1.20:8081';
    expect(resolveBaseUrl()).toBe('http://192.168.1.20:4000/api');
  });

  it('falls back to the Android emulator host or localhost', () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    Platform.OS = 'android';
    expect(resolveBaseUrl()).toBe('http://10.0.2.2:4000/api');
    Platform.OS = 'ios';
    expect(resolveBaseUrl()).toBe('http://localhost:4000/api');
  });

  describe('in a production build', () => {
    const g = globalThis as unknown as { __DEV__: boolean };
    const originalDev = g.__DEV__;
    beforeEach(() => {
      g.__DEV__ = false;
    });
    afterEach(() => {
      g.__DEV__ = originalDev;
    });

    it('refuses to fall back to plain http without EXPO_PUBLIC_API_URL', () => {
      delete process.env.EXPO_PUBLIC_API_URL;
      config.expoConfig.hostUri = '192.168.1.20:8081';
      expect(() => resolveBaseUrl()).toThrow(/EXPO_PUBLIC_API_URL/);
    });

    it('fails the first request with a clear error and never calls fetch', async () => {
      delete process.env.EXPO_PUBLIC_API_URL;
      globalThis.fetch = jest.fn();
      await expect(request('/x')).rejects.toMatchObject({ code: 'INTERNAL', message: expect.stringContaining('EXPO_PUBLIC_API_URL') });
      expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it('uses the variable when it is set', () => {
      process.env.EXPO_PUBLIC_API_URL = 'https://api.example.com/api';
      expect(resolveBaseUrl()).toBe('https://api.example.com/api');
    });
  });
});

describe('request', () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'http://test/api';
    setAuthToken(null);
    setUnauthorizedHandler(null);
    globalThis.fetch = jest.fn();
  });

  afterEach(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
    jest.useRealTimers();
  });

  const fetchMock = () => globalThis.fetch as jest.Mock;

  it('sends JSON, query string and the bearer token', async () => {
    setAuthToken('tok');
    fetchMock().mockResolvedValue(json(200, { ok: true }));
    const result = await request('/x', { method: 'POST', body: { a: 1 }, query: { q: 'a b', skip: undefined, empty: '', n: 0 } });
    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock().mock.calls[0];
    expect(url).toBe('http://test/api/x?q=a%20b&n=0');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok', 'Content-Type': 'application/json' });
    expect(getAuthToken()).toBe('tok');
  });

  it('omits the token when auth is false', async () => {
    setAuthToken('tok');
    fetchMock().mockResolvedValue(json(200, {}));
    await request('/x', { auth: false });
    expect(fetchMock().mock.calls[0][1].headers.Authorization).toBeUndefined();
    expect(fetchMock().mock.calls[0][0]).toBe('http://test/api/x');
  });

  it('returns undefined for 204', async () => {
    fetchMock().mockResolvedValue(json(204));
    await expect(request('/x', { method: 'POST' })).resolves.toBeUndefined();
  });

  it('throws a typed ApiError with code and fields', async () => {
    fetchMock().mockResolvedValue(
      json(400, { error: { code: 'VALIDATION_ERROR', message: 'Bad', fields: { email: 'Invalid' } } }),
    );
    const error = await request('/x').catch((e) => e);
    expect(isApiError(error)).toBe(true);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'VALIDATION_ERROR', message: 'Bad', status: 400, fields: { email: 'Invalid' } });
  });

  it('falls back to INTERNAL for unparseable error bodies', async () => {
    fetchMock().mockResolvedValue({ ok: false, status: 502, text: async () => '<html>' });
    await expect(request('/x')).rejects.toMatchObject({ code: 'INTERNAL', status: 502 });
  });

  it('clears the session on UNAUTHORIZED only when a token was sent', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    fetchMock().mockResolvedValue(json(401, { error: { code: 'UNAUTHORIZED', message: 'no' } }));

    await expect(request('/x')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(handler).not.toHaveBeenCalled();

    setAuthToken('tok');
    await expect(request('/x')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(handler).toHaveBeenCalledTimes(1);

    fetchMock().mockResolvedValue(json(401, { error: { code: 'INVALID_CREDENTIALS', message: 'no' } }));
    await expect(request('/x')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not sign out a newer session on a late UNAUTHORIZED for an old token', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    setAuthToken('old');
    let respond: (r: unknown) => void = () => {};
    fetchMock().mockImplementation(() => new Promise((resolve) => (respond = resolve)));
    const pending = request('/x');
    // The user signs in again while the old request is in flight.
    setAuthToken('new');
    respond(json(401, { error: { code: 'UNAUTHORIZED', message: 'no' } }));
    await expect(pending).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(handler).not.toHaveBeenCalled();
    expect(getAuthToken()).toBe('new');
  });

  it('never clears the session on INVALID_CREDENTIALS from PATCH /me or DELETE /me', async () => {
    const handler = jest.fn();
    setUnauthorizedHandler(handler);
    setAuthToken('tok');
    fetchMock().mockResolvedValue(json(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Wrong password' } }));
    await expect(request('/me', { method: 'PATCH', body: { email: 'x@y.z', currentPassword: 'bad' } })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await expect(request('/me', { method: 'DELETE', body: { password: 'bad' } })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(handler).not.toHaveBeenCalled();
    expect(getAuthToken()).toBe('tok');
  });

  it('maps fetch failures to NETWORK_ERROR', async () => {
    fetchMock().mockRejectedValue(new TypeError('offline'));
    await expect(request('/x')).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
  });

  it('aborts after the timeout', async () => {
    jest.useFakeTimers();
    fetchMock().mockImplementation(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
        }),
    );
    const promise = request('/x', { timeoutMs: 50 });
    const assertion = expect(promise).rejects.toMatchObject({ code: 'NETWORK_ERROR', message: expect.stringContaining('timed out') });
    await jest.advanceTimersByTimeAsync(60);
    await assertion;
  });

  it('turns a 2xx answer that is not JSON into an ApiError instead of returning undefined', async () => {
    fetchMock().mockResolvedValue({ ok: true, status: 200, text: async () => '<html>captive portal</html>' });
    await expect(request('/x')).rejects.toMatchObject({ code: 'BAD_RESPONSE', status: 200 });
  });

  it.each(['null', '[]', '"text"', '42'])('rejects a 2xx answer that is JSON but not an object (%s)', async (body) => {
    fetchMock().mockResolvedValue({ ok: true, status: 200, text: async () => body });
    await expect(request('/x')).rejects.toMatchObject({ code: 'BAD_RESPONSE' });
  });

  it('rejects an empty 2xx body other than 204 (endpoints without content answer 204)', async () => {
    fetchMock().mockResolvedValue({ ok: true, status: 201, text: async () => '' });
    await expect(request('/x')).rejects.toMatchObject({ code: 'BAD_RESPONSE' });
    fetchMock().mockResolvedValue({ ok: true, status: 204, text: async () => '' });
    await expect(request('/x')).resolves.toBeUndefined();
  });

  it('removes its listener from the caller signal when the request ends', async () => {
    const controller = new AbortController();
    const remove = jest.spyOn(controller.signal, 'removeEventListener');
    fetchMock().mockResolvedValue(json(200, { a: 1 }));
    await request('/x', { signal: controller.signal });
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
  });

  it('does not call the caller\'s own abort a timeout', async () => {
    const controller = new AbortController();
    fetchMock().mockImplementation((_u: string, init: { signal: AbortSignal }) =>
      new Promise((_r, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('a'), { name: 'AbortError' })))),
    );
    const promise = request('/x', { signal: controller.signal });
    controller.abort();
    const err = (await promise.catch((e) => e)) as Error;
    expect(err).toMatchObject({ code: 'NETWORK_ERROR' });
    expect(err.message).not.toMatch(/timed out/);
  });

  it('keeps the timeout running while the body is read', async () => {
    jest.useFakeTimers();
    fetchMock().mockImplementation((_url: string, init: { signal: AbortSignal }) =>
      Promise.resolve({
        ok: true,
        status: 200,
        text: () =>
          new Promise((_resolve, reject) => {
            init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
          }),
      }),
    );
    const assertion = expect(request('/x', { timeoutMs: 50 })).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      message: expect.stringContaining('timed out'),
    });
    await jest.advanceTimersByTimeAsync(60);
    await assertion;
  });

  it('maps a body that breaks off to NETWORK_ERROR', async () => {
    fetchMock().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => {
        throw new TypeError('network error');
      },
    });
    await expect(request('/x')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });

  it('honours a caller abort signal', async () => {
    const controller = new AbortController();
    controller.abort();
    fetchMock().mockImplementation((_u: string, init: { signal: AbortSignal }) =>
      init.signal.aborted ? Promise.reject(Object.assign(new Error('a'), { name: 'AbortError' })) : Promise.resolve(json(200, {})),
    );
    await expect(request('/x', { signal: controller.signal })).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    const later = new AbortController();
    fetchMock().mockResolvedValue(json(200, { a: 1 }));
    await expect(request('/x', { signal: later.signal })).resolves.toEqual({ a: 1 });
  });
});
