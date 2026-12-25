import { goBackOr, previousScreenIs } from '@/features/auth/utils/navigation';

describe('goBackOr', () => {
  it('goes back when there is history', () => {
    const router = { canGoBack: () => true, back: jest.fn(), replace: jest.fn() };
    goBackOr(router, '/profile');
    expect(router.back).toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('replaces with the fallback when there is none', () => {
    const router = { canGoBack: () => false, back: jest.fn(), replace: jest.fn() };
    goBackOr(router, '/profile');
    expect(router.replace).toHaveBeenCalledWith('/profile');
    expect(router.back).not.toHaveBeenCalled();
  });
});

describe('previousScreenIs', () => {
  const state = (...names: string[]) => ({ index: names.length - 1, routes: names.map((name) => ({ name })) });

  it('is true when the screen under the login is the target', () => {
    expect(previousScreenIs(state('profile', 'profile/rewards', 'profile/login-register'), '/profile/rewards')).toBe(true);
    expect(previousScreenIs(state('current-booking', 'login-register'), '/current-booking?x=1')).toBe(true);
    expect(previousScreenIs(state('index', 'home/login-register'), '/')).toBe(true);
    expect(previousScreenIs(state('profile', 'profile/login-register'), '/profile')).toBe(true);
  });

  it('is false for another screen, a lone login screen or no state', () => {
    expect(previousScreenIs(state('profile', 'profile/login-register'), '/profile/settings')).toBe(false);
    expect(previousScreenIs(state('profile/login-register'), '/profile')).toBe(false);
    expect(previousScreenIs(undefined, '/profile')).toBe(false);
  });
});
