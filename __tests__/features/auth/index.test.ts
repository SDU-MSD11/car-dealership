import * as auth from '@/features/auth';

describe('features/auth barrel', () => {
  it('exports the public API', () => {
    expect(auth.LoginRegisterForm).toBeDefined();
    expect(auth.LoginRegisterRoute).toBeDefined();
    expect(auth.loginHref('home')).toBe('/home/login-register');
    expect(auth.sanitizeNext).toBeDefined();
    expect(auth.goBackOr).toBeDefined();
    expect(auth.toFormError).toBeDefined();
    expect(auth.isEmail).toBeDefined();
    expect(auth.AUTH_MODES).toEqual(['login', 'register', 'forgot', 'reset']);
  });
});
