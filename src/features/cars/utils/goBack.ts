import { router } from 'expo-router';

/** Goes back, or to Home when the screen was opened directly (deep link, web reload). */
export const goBack = (): void => {
  if (router.canGoBack()) router.back();
  else router.replace('/');
};
