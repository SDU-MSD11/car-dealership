import { distanceMeters, offsetFrom, walkMinutes, DEFAULT_ORIGIN } from '../src/lib/geo';
import { hashPassword, verifyPassword, newResetCode, newSessionToken, sha256 } from '../src/lib/crypto';
import { billableDays, computePricing, lateDays, pointsFor } from '../src/services/pricing';
import { loadConfig } from '../src/config';

const d = (s: string) => new Date(s);

describe('pricing rules', () => {
  it('counts started 24h blocks, minimum one', () => {
    expect(billableDays(d('2030-01-04T10:00Z'), d('2030-01-06T18:00Z'))).toBe(3);
    expect(billableDays(d('2030-01-04T10:00Z'), d('2030-01-04T10:01Z'))).toBe(1);
    expect(billableDays(d('2030-01-04T10:00Z'), d('2030-01-05T10:00Z'))).toBe(1);
    expect(billableDays(d('2030-01-04T10:00Z'), d('2030-01-05T10:01Z'))).toBe(2);
  });

  it('counts started late days', () => {
    const due = d('2030-01-04T10:00Z');
    expect(lateDays(due, d('2030-01-04T09:00Z'))).toBe(0);
    expect(lateDays(due, d('2030-01-04T10:00Z'))).toBe(0);
    expect(lateDays(due, d('2030-01-04T10:01Z'))).toBe(1);
    expect(lateDays(due, d('2030-01-06T09:00Z'))).toBe(2);
  });

  it('computes rewards', () => {
    const medium = { size: 'medium' as const, pricePerDay: 349 };
    const large = { size: 'large' as const, pricePerDay: 499 };
    const small = { size: 'small' as const, pricePerDay: 299 };
    const r = (kind: 'discount50' | 'biggerCar' | 'freeDay') => [{ id: 'r', kind, title: kind }];
    expect(computePricing(medium, 3, [])).toMatchObject({ subtotal: 1047, total: 1047, reward: null });
    expect(computePricing(medium, 3, r('discount50')).total).toBe(997);
    expect(computePricing(large, 3, r('biggerCar'))).toMatchObject({ discount: 450, total: 1047 });
    expect(computePricing(medium, 3, r('biggerCar')).reward).toBeNull();
    expect(computePricing(small, 2, r('freeDay'))).toMatchObject({ discount: 299, total: 299 });
    expect(computePricing(large, 2, r('freeDay')).reward).toBeNull();
    expect(computePricing({ size: 'large', pricePerDay: 300 }, 2, r('biggerCar')).reward).toBeNull();
  });

  it('never goes below zero and awards floor(total/10) points', () => {
    expect(computePricing({ size: 'small', pricePerDay: 30 }, 1, [{ id: 'r', kind: 'discount50', title: 't' }]).total).toBe(0);
    expect(pointsFor(1047)).toBe(104);
    expect(pointsFor(9)).toBe(0);
  });
});

describe('geo', () => {
  it('walk minutes are max(1, round(m / 80))', () => {
    expect(walkMinutes(0)).toBe(1);
    expect(walkMinutes(239)).toBe(3);
    expect(walkMinutes(280)).toBe(4);
    expect(walkMinutes(640)).toBe(8);
  });

  it('offsets and distances agree', () => {
    for (const [n, e] of [[240, 0], [-300, -375], [0, 640]] as const) {
      const p = offsetFrom(DEFAULT_ORIGIN, n, e);
      expect(distanceMeters(DEFAULT_ORIGIN, p)).toBeCloseTo(Math.hypot(n, e), 0);
    }
  });
});

describe('crypto and config', () => {
  it('hashes passwords with salted scrypt and verifies them', async () => {
    const a = await hashPassword('secret-password');
    const b = await hashPassword('secret-password');
    expect(a).not.toBe(b);
    expect(await verifyPassword('secret-password', a)).toBe(true);
    expect(await verifyPassword('secret-passwore', a)).toBe(false);
    expect(await verifyPassword('x', 'garbage')).toBe(false);
  });

  it('creates 32 byte tokens and 6 digit codes', () => {
    const { token, tokenHash } = newSessionToken();
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    expect(tokenHash).toBe(sha256(token));
    for (let i = 0; i < 50; i += 1) expect(newResetCode()).toMatch(/^\d{6}$/);
  });

  it('config defaults and production guard', () => {
    const c = loadConfig({ NODE_ENV: 'development' });
    expect(c).toMatchObject({ host: '0.0.0.0', port: 4000, corsOrigins: ['http://localhost:8081'] });
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(/APP_SECRET/);
    expect(() => loadConfig({ NODE_ENV: 'development', PORT: 'abc' })).toThrow(/PORT/);
    expect(loadConfig({ NODE_ENV: 'development', CORS_ORIGINS: 'http://a.dev, http://b.dev' }).corsOrigins).toEqual(['http://a.dev', 'http://b.dev']);
  });

  it('production never falls back to localhost for CORS_ORIGINS', () => {
    const prod = { NODE_ENV: 'production', APP_SECRET: 'x'.repeat(40), DATABASE_URL: 'postgres://u:p@db/x' };
    expect(() => loadConfig(prod)).toThrow(/CORS_ORIGINS/);
    expect(loadConfig({ ...prod, CORS_ORIGINS: 'https://app.example.com' }).corsOrigins).toEqual(['https://app.example.com']);
    expect(loadConfig({ ...prod, CORS_ORIGINS: '' }).corsOrigins).toEqual([]);
    expect(loadConfig({ NODE_ENV: 'test' }).corsOrigins).toEqual(['http://localhost:8081']);
  });
});
