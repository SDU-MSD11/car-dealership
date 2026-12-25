import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { SplashView } from '@/components/layout/SplashView';

export const SPLASH_DURATION_MS = 800;

/** Direct route to the branded splash; the root layout shows the same view while loading. */
const SplashScreen = () => {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace('/');
    }, SPLASH_DURATION_MS);

    return () => clearTimeout(timer);
  }, [router]);

  return <SplashView />;
};

export default SplashScreen;
