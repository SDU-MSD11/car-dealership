import { LOGIN_ROUTES, LOGIN_ROUTE_PATHS, loginHref } from '@/features/auth/utils/loginRoute';

describe('loginHref', () => {
  it('has one login route per tab stack', () => {
    expect(LOGIN_ROUTES).toEqual({
      home: '/home/login-register',
      profile: '/profile/login-register',
      booking: '/booking/login-register',
    });
    expect(LOGIN_ROUTE_PATHS).toHaveLength(3);
  });

  it('builds the href for a stack with encoded params and skips empty ones', () => {
    expect(loginHref('profile')).toBe('/profile/login-register');
    expect(loginHref('profile', { next: '/profile/edit' })).toBe('/profile/login-register?next=%2Fprofile%2Fedit');
    expect(loginHref('home', { carId: 'a b', next: undefined, mode: '' })).toBe('/home/login-register?carId=a%20b');
  });
});
