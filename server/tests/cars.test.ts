import request from 'supertest';
import { PLATES, carId, setup, type TestEnv } from './helpers';

let env: TestEnv;
beforeAll(async () => {
  env = await setup();
});
afterAll(async () => {
  await env.close();
});

const api = () => request(env.app);
const plates = (body: { cars: { plate: string }[] }) => body.cars.map((c) => c.plate);

describe('GET /api/cars', () => {
  it('is public, sorted by distance from Israels Plads, with exact walking times for the design cars', async () => {
    const res = await api().get('/api/cars');
    expect(res.status).toBe(200);
    expect(res.body.cars).toHaveLength(8);
    const [yaris, niro, fiat] = res.body.cars;
    expect(plates(res.body).slice(0, 3)).toEqual([PLATES.yaris, PLATES.niro, PLATES.fiat]);
    expect(yaris).toMatchObject({ maker: 'Toyota', model: 'Yaris', pricePerDay: 349, seats: 5, fuel: 'petrol', transmission: 'Manual', largeBags: 2, size: 'medium', illustration: 'blue', walkMinutes: 3 });
    expect(yaris.zone).toMatchObject({ name: 'Zone B', place: 'Israels Plads', latitude: 55.6831, longitude: 12.5716 });
    expect(niro).toMatchObject({ maker: 'Kia', model: 'Niro', pricePerDay: 499, seats: 5, fuel: 'electric', transmission: 'Automatic', largeBags: 3, size: 'large', illustration: 'white', walkMinutes: 6 });
    expect(fiat).toMatchObject({ maker: 'Fiat', model: '500', pricePerDay: 299, seats: 4, fuel: 'petrol', transmission: 'Manual', largeBags: 1, size: 'small', illustration: 'dark', walkMinutes: 8 });
    expect(yaris.distanceMeters).toBeGreaterThanOrEqual(200);
    expect(yaris.distanceMeters).toBeLessThan(280);
    const distances = res.body.cars.map((c: { distanceMeters: number }) => c.distanceMeters);
    expect([...distances].sort((a, b) => a - b)).toEqual(distances);
    for (const car of res.body.cars) {
      expect(car.walkMinutes).toBe(Math.max(1, Math.round(car.distanceMeters / 80)));
      expect(car.description.length).toBeGreaterThan(10);
    }
  });

  it('uses the lat/lng supplied and reports a 1 minute minimum walk', async () => {
    const car = (await api().get('/api/cars')).body.cars[0];
    const here = await api().get('/api/cars').query({ lat: car.latitude, lng: car.longitude });
    expect(here.body.cars[0].plate).toBe(car.plate);
    expect(here.body.cars[0].distanceMeters).toBe(0);
    expect(here.body.cars[0].walkMinutes).toBe(1);
    const far = await api().get('/api/cars').query({ lat: 55.6993, lng: 12.5436 }); // Zone E
    expect(far.body.cars[0].plate).toBe('DK 27 058');
  });

  it('filters by fuel (single and comma separated), transmission, seats and price', async () => {
    const electric = await api().get('/api/cars').query({ fuel: 'electric' });
    expect(plates(electric.body)).toEqual([PLATES.niro, 'DK 55 120', 'DK 30 281']);
    const mixed = await api().get('/api/cars').query({ fuel: 'diesel,hybrid' });
    expect(plates(mixed.body)).toEqual(['DK 27 058', 'DK 64 733']);
    const manual = await api().get('/api/cars').query({ transmission: 'Manual' });
    expect(manual.body.cars.every((c: { transmission: string }) => c.transmission === 'Manual')).toBe(true);
    expect(manual.body.cars).toHaveLength(4);
    const seats = await api().get('/api/cars').query({ minSeats: 5 });
    expect(seats.body.cars.every((c: { seats: number }) => c.seats >= 5)).toBe(true);
    const cheap = await api().get('/api/cars').query({ maxPrice: 349 });
    expect(plates(cheap.body)).toEqual([PLATES.yaris, PLATES.fiat, 'DK 73 492']);
    const combined = await api().get('/api/cars').query({ fuel: 'electric', maxPrice: 449, minSeats: 5 });
    expect(plates(combined.body)).toEqual(['DK 55 120']);
  });

  it('searches maker, model, "maker model", zone name and place case-insensitively', async () => {
    const q = async (text: string) => plates((await api().get('/api/cars').query({ q: text })).body);
    expect(await q('kia')).toEqual([PLATES.niro]);
    expect(await q('YARIS')).toEqual([PLATES.yaris]);
    expect(await q('toyota yaris')).toEqual([PLATES.yaris]);
    expect(await q('Zone B')).toEqual([PLATES.yaris]);
    expect(await q('israels')).toEqual([PLATES.yaris]);
    expect(await q('kongens')).toEqual([PLATES.fiat, 'DK 73 492']);
    expect(await q('nothing like this')).toEqual([]);
    expect(await q('%')).toEqual([]); // wildcards are literal
    expect(await q('_')).toEqual([]);
  });

  it('sorts by price and seats with distance as tie-break', async () => {
    const price = await api().get('/api/cars').query({ sort: 'price' });
    expect(plates(price.body).slice(0, 3)).toEqual([PLATES.fiat, 'DK 73 492', PLATES.yaris]);
    const prices = price.body.cars.map((c: { pricePerDay: number }) => c.pricePerDay);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    const seats = await api().get('/api/cars').query({ sort: 'seats' });
    const s = seats.body.cars.map((c: { seats: number }) => c.seats);
    expect([...s].sort((a, b) => b - a)).toEqual(s);
    expect(plates(seats.body).slice(0, 2)).toEqual([PLATES.yaris, PLATES.niro]);
  });

  it('rejects bad query parameters with 400', async () => {
    for (const query of [
      { lat: '55.6' },
      { lng: '12.5' },
      { lat: 'abc', lng: '1' },
      { lat: '95', lng: '1' },
      { sort: 'cheapest' },
      { fuel: 'rocket' },
      { transmission: 'CVT' },
      { minSeats: '-1' },
      { maxPrice: 'free' },
      { surprise: '1' },
    ]) {
      const res = await api().get('/api/cars').query(query);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    expect((await api().get('/api/cars?q=a&q=b')).status).toBe(400);
    expect((await api().get('/api/cars').query({ q: "'; DROP TABLE cars;--" })).status).toBe(200);
    expect((await env.pool.query('SELECT count(*) FROM cars')).rows[0].count).toBe('8');
  });
});

describe('GET /api/cars/:id and /api/zones', () => {
  it('returns one car with distance for the given origin', async () => {
    const id = await carId(env, PLATES.niro);
    const res = await api().get(`/api/cars/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.car).toMatchObject({ id, plate: PLATES.niro, walkMinutes: 6 });
    const other = await api().get(`/api/cars/${id}`).query({ lat: 55.6993, lng: 12.5436 });
    expect(other.body.car.walkMinutes).not.toBe(6);
    expect((await api().get('/api/cars/00000000-0000-4000-8000-000000000000')).status).toBe(404);
  });

  it('lists the five zones', async () => {
    const res = await api().get('/api/zones');
    expect(res.body.zones.map((z: { name: string }) => z.name)).toEqual(['Zone A', 'Zone B', 'Zone C', 'Zone D', 'Zone E']);
    expect(res.body.zones.find((z: { name: string }) => z.name === 'Zone B')).toMatchObject({ place: 'Israels Plads', latitude: 55.6831, longitude: 12.5716 });
  });

  it('health check', async () => {
    expect((await api().get('/api/health')).body).toEqual({ ok: true });
  });
});
