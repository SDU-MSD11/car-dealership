/**
 * The login screen exists once per tab stack, so opening it pushes onto the stack the user is already in.
 * Going on after login then replaces the login screen in that same stack and Back returns to where the user came from.
 */
export type LoginSection = 'home' | 'profile' | 'booking';

export const LOGIN_ROUTES: Record<LoginSection, string> = {
  home: '/home/login-register',
  profile: '/profile/login-register',
  booking: '/booking/login-register',
};

export const LOGIN_ROUTE_PATHS: ReadonlyArray<string> = Object.values(LOGIN_ROUTES);

/** `/profile/login-register?next=...` for the given stack. Values are URL-encoded. */
export function loginHref(section: LoginSection, params: Record<string, string | undefined> = {}): string {
  const query = Object.entries(params)
    .filter((entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  return query ? `${LOGIN_ROUTES[section]}?${query}` : LOGIN_ROUTES[section];
}
