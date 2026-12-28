import { useMemo } from 'react';
import { vars } from 'nativewind';
import { usePreferencesStore } from '@/store/usePreferencesStore';
import { buildThemeVars, getColors, getTextScale } from '@/utils/theme';
import type { ThemeColors } from '@/utils/theme';

export interface Theme {
  colors: ThemeColors;
  highContrast: boolean;
  textScale: number;
}

/** Resolved colours for places that need raw values (SVG icons, the illustration, the map). */
export function useTheme(): Theme {
  const textSize = usePreferencesStore((s) => s.settings.textSize);
  const highContrast = usePreferencesStore((s) => s.settings.highContrast);
  return useMemo(
    () => ({ colors: getColors(highContrast), highContrast, textScale: getTextScale(textSize) }),
    [textSize, highContrast],
  );
}

/** Raw CSS variable map (`--c-*`, `--fs-*`, `--lh-*`) for the current preferences. */
export function useThemeVars(): Record<string, string> {
  const textSize = usePreferencesStore((s) => s.settings.textSize);
  const highContrast = usePreferencesStore((s) => s.settings.highContrast);
  return useMemo(() => buildThemeVars(textSize, highContrast), [textSize, highContrast]);
}

/** NativeWind `style` object that sets every theme CSS variable. Apply it to a root View. */
export function useThemeVarsStyle() {
  const themeVars = useThemeVars();
  return useMemo(() => vars(themeVars), [themeVars]);
}
