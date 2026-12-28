import type { Href } from 'expo-router';

interface RouterLike {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: Href) => void;
}

interface StackStateLike {
  index?: number;
  routes?: ReadonlyArray<{ name: string }>;
}

/**
 * True when the screen below the current one in this stack is `path` (login was opened from the very screen the
 * user wants to get back to). Going back then returns to that screen instead of stacking a second copy on top of it.
 */
export function previousScreenIs(state: StackStateLike | undefined, path: string): boolean {
  const index = state?.index ?? 0;
  const below = state?.routes?.[index - 1];
  if (!below) return false;
  const name = path.split('?')[0].replace(/^\/+/, '') || 'index';
  return below.name === name || below.name === `${name}/index`;
}

/** Go back when there is history, otherwise replace with `fallback` (deep links, page reloads on web). */
export function goBackOr(router: RouterLike, fallback: string): void {
  if (router.canGoBack()) router.back();
  else router.replace(fallback as Href);
}
