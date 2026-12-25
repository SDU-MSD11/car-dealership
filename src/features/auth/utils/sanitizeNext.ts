import { LOGIN_ROUTE_PATHS } from './loginRoute';

/**
 * Every screen that may be a post-login target, as the URL expo-router shows it (route groups such as `(main)` and
 * `(home)` do not appear in URLs). The three login screens are deliberately missing: they would loop back into login.
 * Parameters are query strings (`?id=`, `?carId=`); no route has a dynamic path segment.
 */
export const NEXT_ROUTES: ReadonlyArray<string> = [
  '/',
  '/splash',
  '/support',
  '/current-booking',
  '/profile',
  '/profile/edit',
  '/profile/rewards',
  '/profile/settings',
  '/home/car-details',
  '/home/booking-details',
  '/home/booking-failed',
  '/home/filter-sort',
  '/home/full-car-list',
  '/home/expanded-map',
  '/booking/confirmation',
  '/booking/receipt',
  '/booking/return-confirmed',
  '/booking/return-system',
].filter((route) => !LOGIN_ROUTE_PATHS.includes(route));

/**
 * Accepts a `next` route param and returns it only when it is one of the app's own routes, written in canonical form
 * (route groups removed, repeated or trailing slashes collapsed, `.`/`..` resolved) followed by the original query
 * string. Anything else returns null so the caller falls back to its default destination.
 */
export function sanitizeNext(raw: unknown): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') return null;
  const input = value.trim();
  if (!input.startsWith('/') || input.startsWith('//')) return null; // relative, scheme or protocol-relative
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\\]/.test(input)) return null;

  const cut = input.search(/[?#]/);
  const pathPart = cut === -1 ? input : input.slice(0, cut);
  const rest = cut === -1 ? '' : input.slice(cut);

  let decoded: string;
  try {
    decoded = decodeURIComponent(pathPart);
  } catch {
    return null;
  }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\\]/.test(decoded)) return null;

  const segments: string[] = [];
  for (const segment of decoded.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      if (!segments.length) return null;
      segments.pop();
      continue;
    }
    if (/^\(.*\)$/.test(segment)) continue; // route group, not part of the URL
    segments.push(segment);
  }
  const canonical = `/${segments.join('/')}`;
  if (!NEXT_ROUTES.includes(canonical)) return null;
  return `${canonical}${rest}`;
}
