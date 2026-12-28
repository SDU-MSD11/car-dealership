import '../../global.css';
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_700Bold,
  useFonts,
} from '@expo-google-fonts/atkinson-hyperlegible-next';
import { SplashView } from '@/components/layout/SplashView';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { useAuthStore } from '@/store/useAuthStore';
import { usePreferencesStore } from '@/store/usePreferencesStore';

export default function Layout() {
  const [fontsLoaded, fontError] = useFonts({
    AtkinsonHyperlegibleNext_400Regular,
    AtkinsonHyperlegibleNext_600SemiBold,
    AtkinsonHyperlegibleNext_700Bold,
  });
  const authStatus = useAuthStore((s) => s.status);
  const prefsHydrated = usePreferencesStore((s) => s.hydrated);

  useEffect(() => {
    void usePreferencesStore.getState().hydrate();
    void useAuthStore.getState().hydrate();
  }, []);

  const ready = (fontsLoaded || !!fontError) && authStatus !== 'loading' && prefsHydrated;

  return (
    <ThemeProvider>
      <StatusBar style="dark" />
      {ready ? (
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="splash" />
          <Stack.Screen name="(main)" />
        </Stack>
      ) : (
        <SplashView />
      )}
    </ThemeProvider>
  );
}
