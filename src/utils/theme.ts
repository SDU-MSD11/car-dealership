import type { TextSize } from '@/utils/api/types';

/**
 * Design tokens that change at runtime (high contrast, text size).
 * The Tailwind config only references CSS variables (`var(--c-page)`, `var(--fs-body)`), and
 * `ThemeProvider` sets those variables from `buildThemeVars`. global.css holds the light defaults.
 */

export interface ThemeColors {
  page: string;
  card: string;
  surface: string;
  tint: string;
  line: string;
  ink: string;
  inkSoft: string;
  dark: string;
  onDark: string;
  outline: string;
  raised: string;
  accent: string;
  link: string;
  icon: string;
  track: string;
  positive: string;
  positiveSoft: string;
  negative: string;
  negativeSoft: string;
  caution: string;
  cautionSoft: string;
  mapLand: string;
  mapBlock: string;
  mapRoad: string;
  mapWater: string;
}

export const lightColors: ThemeColors = {
  page: '#fafafa',
  card: '#ffffff',
  surface: '#f4f1f3',
  tint: '#e8ecf2',
  line: '#d5cad1',
  ink: '#0d070a',
  inkSoft: '#654858',
  dark: '#212632',
  onDark: '#ffffff',
  outline: '#607597',
  raised: '#cbd4e1',
  accent: '#0087ff',
  link: '#005fb8',
  icon: '#607597',
  track: '#e9e3e7',
  positive: '#32c71b',
  positiveSoft: '#e9fbe6',
  negative: '#e81739',
  negativeSoft: '#feecef',
  caution: '#efbb10',
  cautionSoft: '#fef8e1',
  mapLand: '#e9e3e7',
  mapBlock: '#ddd4da',
  mapRoad: '#ffffff',
  mapWater: '#cbd4e1',
};

/** High contrast: pure ink on white, strong borders, darker accents. */
export const highContrastColors: ThemeColors = {
  ...lightColors,
  page: '#ffffff',
  surface: '#ffffff',
  tint: '#f0f0f0',
  line: '#0d070a',
  ink: '#000000',
  inkSoft: '#000000',
  dark: '#000000',
  outline: '#000000',
  raised: '#000000',
  accent: '#0050b8',
  link: '#0033a0',
  icon: '#000000',
  track: '#9a9a9a',
  positive: '#0a6b00',
  positiveSoft: '#ffffff',
  negative: '#b00020',
  negativeSoft: '#ffffff',
  caution: '#8a5a00',
  cautionSoft: '#ffffff',
};

export const TEXT_SIZE_SCALE: Record<TextSize, number> = {
  normal: 1,
  large: 1.15,
  extraLarge: 1.3,
};

/** Base font sizes in px at "normal"; the key becomes `text-<key>` in Tailwind. */
export const BASE_FONT_SIZES = {
  caption: 12,
  small: 14,
  body: 16,
  subheading: 18,
  heading: 20,
  title: 24,
  result: 30,
  /** Avatar initials. */
  display: 28,
} as const;

export type FontSizeKey = keyof typeof BASE_FONT_SIZES;

/** Line height as a multiple of the font size: reading sizes use 1.5 (16px text gets 24px), headings are tighter. */
export const LINE_HEIGHT_RATIO: Record<FontSizeKey, number> = {
  caption: 1.4,
  small: 1.5,
  body: 1.5,
  subheading: 1.35,
  heading: 1.3,
  title: 1.3,
  result: 1.3,
  display: 1.2,
};

const kebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export function getColors(highContrast: boolean): ThemeColors {
  return highContrast ? highContrastColors : lightColors;
}

export function getTextScale(textSize: TextSize): number {
  return TEXT_SIZE_SCALE[textSize] ?? 1;
}

/** CSS variables (`--c-*`, `--fs-*`, `--lh-*`) for the given preferences. */
export function buildThemeVars(textSize: TextSize, highContrast: boolean): Record<string, string> {
  const out: Record<string, string> = {};
  const colors = getColors(highContrast);
  (Object.keys(colors) as (keyof ThemeColors)[]).forEach((key) => {
    out[`--c-${kebab(key)}`] = colors[key];
  });
  const scale = getTextScale(textSize);
  (Object.keys(BASE_FONT_SIZES) as FontSizeKey[]).forEach((key) => {
    const size = Math.round(BASE_FONT_SIZES[key] * scale);
    out[`--fs-${key}`] = `${size}px`;
    out[`--lh-${key}`] = `${Math.round(size * LINE_HEIGHT_RATIO[key])}px`;
  });
  return out;
}

export const FONT_FAMILY = {
  regular: 'AtkinsonHyperlegibleNext_400Regular',
  semibold: 'AtkinsonHyperlegibleNext_600SemiBold',
  bold: 'AtkinsonHyperlegibleNext_700Bold',
} as const;
