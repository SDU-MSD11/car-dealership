import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { useThemeVars, useThemeVarsStyle } from '@/hooks/useTheme';

/**
 * Applies the colour + font size CSS variables for the current preferences to the whole tree.
 * Native: NativeWind `vars()` through React context (works through Modals too).
 * Web: the same variables also go on <html> so portals (Modal) inherit them.
 */
export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const themeVars = useThemeVars();
  const style = useThemeVarsStyle();

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    Object.entries(themeVars).forEach(([key, value]) => {
      document.documentElement.style.setProperty(key, value);
    });
  }, [themeVars]);

  return (
    <View style={style} className="flex-1 bg-page">
      {children}
    </View>
  );
};
