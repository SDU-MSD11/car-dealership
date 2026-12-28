import {
  BASE_FONT_SIZES,
  FONT_FAMILY,
  TEXT_SIZE_SCALE,
  buildThemeVars,
  getColors,
  getTextScale,
  highContrastColors,
  lightColors,
} from '@/utils/theme';

describe('theme', () => {
  it('builds colour variables for light and high contrast', () => {
    const light = buildThemeVars('normal', false);
    expect(light['--c-page']).toBe('#fafafa');
    expect(light['--c-ink-soft']).toBe(lightColors.inkSoft);
    expect(light['--c-on-dark']).toBe('#ffffff');
    expect(light['--c-positive-soft']).toBe('#e9fbe6');

    const hc = buildThemeVars('normal', true);
    expect(hc['--c-ink-soft']).toBe('#000000');
    expect(hc['--c-outline']).toBe(highContrastColors.outline);
    expect(getColors(true)).toBe(highContrastColors);
    expect(getColors(false)).toBe(lightColors);
  });

  it('scales every font size with the text size', () => {
    expect(buildThemeVars('normal', false)['--fs-body']).toBe('16px');
    expect(buildThemeVars('large', false)['--fs-body']).toBe(`${Math.round(16 * TEXT_SIZE_SCALE.large)}px`);
    expect(buildThemeVars('extraLarge', false)['--fs-title']).toBe(`${Math.round(24 * TEXT_SIZE_SCALE.extraLarge)}px`);
    Object.keys(BASE_FONT_SIZES).forEach((key) => {
      expect(buildThemeVars('extraLarge', false)[`--lh-${key}`]).toMatch(/px$/);
    });
    expect(getTextScale('large')).toBe(1.15);
    expect(getTextScale('bogus' as never)).toBe(1);
  });

  it('names the font families per weight', () => {
    expect(FONT_FAMILY.bold).toBe('AtkinsonHyperlegibleNext_700Bold');
  });
});
