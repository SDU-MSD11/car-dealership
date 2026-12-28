import { sanitizeNext } from '@/features/auth/utils/sanitizeNext';

describe('sanitizeNext', () => {
  it.each(['/', '/profile', '/support', '/current-booking', '/home/booking-details?carId=3', '/booking/receipt?id=a%20b', '/profile/settings#top'])('accepts the internal path %s', (path) => {
    expect(sanitizeNext(path)).toBe(path);
  });

  it('uses the first value of an array param', () => {
    expect(sanitizeNext(['/profile', '/other'])).toBe('/profile');
  });

  it.each([
    '//evil.com',
    '///evil.com',
    'https://evil.com',
    'http://evil.com/x',
    'javascript:alert(1)',
    'evil.com',
    'profile',
    '/\\evil.com',
    '/path\\with\\backslash',
    '/%2F/evil.com',
    '/bad\nnewline',
    '/bad%',
    '',
    '   ',
  ])('rejects %j', (value) => {
    expect(sanitizeNext(value)).toBeNull();
  });

  it('rejects the login screen of every stack (redirect loop)', () => {
    expect(sanitizeNext('/home/login-register?carId=1')).toBeNull();
    expect(sanitizeNext('/profile/login-register')).toBeNull();
    expect(sanitizeNext('/booking/login-register?next=%2Fx')).toBeNull();
  });

  it.each([
    '/(home)/home/login-register',
    '/(main)/(home)/home/login-register',
    '/home//login-register',
    '/home/./login-register',
    '/home/x/../login-register?carId=1',
    '/home/login-register/',
    '/(main)/(profile)/profile/login-register',
    '/%28main%29/%28booking%29/booking/login-register',
    '/booking//login-register?next=%2Fx',
  ])('rejects the login screen written differently: %s', (value) => {
    expect(sanitizeNext(value)).toBeNull();
  });

  it.each(['/unknown', '/home', '/home/nope', '/booking', '/profile/edit/extra', '/..', '/home/../../etc', '/Home/car-details', '/home/car-details.html'])(
    'rejects %s because it is not a route of the app',
    (value) => {
      expect(sanitizeNext(value)).toBeNull();
    },
  );

  it('writes accepted routes in canonical form, keeping the query string', () => {
    expect(sanitizeNext('/(main)/(home)/home/car-details?id=3')).toBe('/home/car-details?id=3');
    expect(sanitizeNext('/home//booking-details/?carId=1')).toBe('/home/booking-details?carId=1');
    expect(sanitizeNext('/(main)/(home)')).toBe('/');
    expect(sanitizeNext('/%68ome/car-details')).toBe('/home/car-details');
  });

  it('rejects values that are not strings', () => {
    expect(sanitizeNext(undefined)).toBeNull();
    expect(sanitizeNext(null)).toBeNull();
    expect(sanitizeNext(42)).toBeNull();
    expect(sanitizeNext([])).toBeNull();
  });

  it('trims surrounding whitespace', () => {
    expect(sanitizeNext('  /profile ')).toBe('/profile');
  });
});
