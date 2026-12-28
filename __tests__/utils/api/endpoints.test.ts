import { api, setAuthToken } from '@/utils/api';
import type { Settings } from '@/utils/api';

const ok = (status: number, body?: unknown) => ({
  ok: true,
  status,
  text: async () => (body === undefined ? '' : JSON.stringify(body)),
});

const call = (n = 0) => {
  const [url, init] = (globalThis.fetch as jest.Mock).mock.calls[n];
  return { url: url as string, method: init.method as string, body: init.body ? JSON.parse(init.body) : undefined, headers: init.headers };
};

describe('api endpoints', () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'http://test/api';
    setAuthToken('tok');
    globalThis.fetch = jest.fn();
  });

  afterEach(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
    setAuthToken(null);
  });

  const reply = (status: number, body?: unknown) => (globalThis.fetch as jest.Mock).mockResolvedValue(ok(status, body));

  it('health and auth', async () => {
    reply(200, { ok: true });
    await api.health();
    expect(call()).toMatchObject({ url: 'http://test/api/health', method: 'GET' });
    expect(call().headers.Authorization).toBeUndefined();

    reply(201, { token: 't', user: { id: '1' } });
    await expect(api.register({ name: 'A', email: 'a@b.c', password: 'password1' })).resolves.toEqual({ token: 't', user: { id: '1' } });
    expect(call(1)).toMatchObject({ url: 'http://test/api/auth/register', method: 'POST', body: { name: 'A', email: 'a@b.c', password: 'password1' } });

    await api.login({ email: 'a@b.c', password: 'x' });
    expect(call(2)).toMatchObject({ url: 'http://test/api/auth/login', method: 'POST' });
    expect(call(2).headers.Authorization).toBeUndefined();

    reply(204);
    await api.logout();
    expect(call(3)).toMatchObject({ url: 'http://test/api/auth/logout', method: 'POST' });
    expect(call(3).headers.Authorization).toBe('Bearer tok');

    reply(202, { ok: true });
    await api.forgotPassword({ email: 'a@b.c' });
    expect(call(4)).toMatchObject({ url: 'http://test/api/auth/forgot-password', body: { email: 'a@b.c' } });

    reply(204);
    await api.resetPassword({ email: 'a@b.c', code: '123456', password: 'newpassword' });
    expect(call(5)).toMatchObject({ url: 'http://test/api/auth/reset-password', method: 'POST' });
  });

  it('me, settings and cards', async () => {
    reply(200, { user: { id: '1' } });
    await expect(api.getMe()).resolves.toEqual({ id: '1' });
    await api.updateMe({ name: 'B', phone: null });
    expect(call(1)).toMatchObject({ url: 'http://test/api/me', method: 'PATCH', body: { name: 'B', phone: null } });

    reply(204);
    await api.deleteMe({ password: 'pw' });
    expect(call(2)).toMatchObject({ method: 'DELETE', body: { password: 'pw' } });

    const settings = { textSize: 'large' } as Settings;
    reply(200, { settings });
    await expect(api.getSettings()).resolves.toEqual(settings);
    await expect(api.updateSettings({ highContrast: true })).resolves.toEqual(settings);
    const last = (globalThis.fetch as jest.Mock).mock.calls.length - 1;
    expect(call(last)).toMatchObject({ url: 'http://test/api/me/settings', method: 'PATCH', body: { highContrast: true } });

    reply(200, { cards: [{ id: 'c1' }] });
    await expect(api.listCards()).resolves.toEqual([{ id: 'c1' }]);
    reply(201, { card: { id: 'c2' } });
    await expect(api.addCard({ brand: 'Visa', last4: '4821', expMonth: 1, expYear: 2030 })).resolves.toEqual({ id: 'c2' });
    reply(200, { card: { id: 'c2', isDefault: true } });
    await api.setDefaultCard('c 2');
    let n = (globalThis.fetch as jest.Mock).mock.calls.length - 1;
    expect(call(n)).toMatchObject({ url: 'http://test/api/me/cards/c%202', method: 'PATCH', body: { isDefault: true } });
    reply(204);
    await api.deleteCard('c2');
    n = (globalThis.fetch as jest.Mock).mock.calls.length - 1;
    expect(call(n)).toMatchObject({ url: 'http://test/api/me/cards/c2', method: 'DELETE' });
  });

  it('cars and zones are public and build the query', async () => {
    reply(200, { cars: [] });
    await api.listCars({ lat: 55.6, lng: 12.5, q: ' yaris ', fuel: ['petrol', 'hybrid'], transmission: 'Manual', minSeats: 4, maxPrice: 400, sort: 'price' });
    const { url, headers } = call();
    expect(headers.Authorization).toBeUndefined();
    expect(url).toContain('http://test/api/cars?');
    expect(url).toContain('lat=55.6');
    expect(url).toContain('q=yaris');
    expect(url).toContain('fuel=petrol%2Chybrid');
    expect(url).toContain('transmission=Manual');
    expect(url).toContain('minSeats=4');
    expect(url).toContain('maxPrice=400');
    expect(url).toContain('sort=price');

    await api.listCars();
    expect(call(1).url).toBe('http://test/api/cars');
    await api.listCars({ fuel: 'electric' });
    expect(call(2).url).toBe('http://test/api/cars?fuel=electric');

    reply(200, { car: { id: '7' } });
    await expect(api.getCar('7', { lat: 1, lng: 2 })).resolves.toEqual({ id: '7' });
    expect(call(3).url).toBe('http://test/api/cars/7?lat=1&lng=2');
    await api.getCar('7');
    expect(call(4).url).toBe('http://test/api/cars/7');

    reply(200, { zones: [{ id: 'z' }] });
    await expect(api.listZones()).resolves.toEqual([{ id: 'z' }]);
  });

  it('bookings and rewards', async () => {
    const input = { carId: '1', pickupAt: 'a', returnAt: 'b' };
    reply(200, { quote: { total: 1 } });
    await expect(api.quoteBooking(input)).resolves.toEqual({ total: 1 });
    expect(call()).toMatchObject({ url: 'http://test/api/bookings/quote', method: 'POST', body: input });

    reply(201, { booking: { id: 'b1' } });
    await expect(api.createBooking({ ...input, dropoffZoneId: 'z', cardId: 'c' })).resolves.toEqual({ id: 'b1' });
    expect(call(1)).toMatchObject({ url: 'http://test/api/bookings', method: 'POST' });

    reply(200, { booking: null });
    await expect(api.getCurrentBooking()).resolves.toBeNull();
    expect(call(2).url).toBe('http://test/api/bookings/current');

    reply(200, { booking: { id: 'b1' } });
    await api.getBooking('b1');
    expect(call(3).url).toBe('http://test/api/bookings/b1');
    await api.returnBooking('b1');
    expect(call(4)).toMatchObject({ url: 'http://test/api/bookings/b1/return', method: 'POST' });

    reply(200, { points: 1250, rewards: [], available: [] });
    await expect(api.getRewards()).resolves.toEqual({ points: 1250, rewards: [], available: [] });
    reply(200, { points: 950, available: [] });
    await api.redeemReward('r1');
    expect(call(6)).toMatchObject({ url: 'http://test/api/rewards/r1/redeem', method: 'POST' });
  });

  it('support messages', async () => {
    reply(201, { id: 'm1' });
    await expect(api.sendSupportMessage({ message: 'Hi', name: 'A', email: 'a@b.c' })).resolves.toBe('m1');
    expect(call()).toMatchObject({ url: 'http://test/api/support/messages', method: 'POST' });
  });
});
