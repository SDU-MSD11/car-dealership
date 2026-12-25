import { act, renderHook } from '@testing-library/react-native';
import { useTheme, useThemeVars, useThemeVarsStyle } from '@/hooks/useTheme';
import { DEFAULT_SETTINGS, usePreferencesStore } from '@/store/usePreferencesStore';
import { highContrastColors, lightColors } from '@/utils/theme';

describe('useTheme', () => {
  beforeEach(() => usePreferencesStore.setState({ settings: DEFAULT_SETTINGS }));

  it('returns resolved colours and scale from the preferences', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current).toEqual({ colors: lightColors, highContrast: false, textScale: 1 });
    act(() => usePreferencesStore.setState({ settings: { ...DEFAULT_SETTINGS, highContrast: true, textSize: 'large' } }));
    expect(result.current.colors).toBe(highContrastColors);
    expect(result.current.textScale).toBe(1.15);
  });

  it('returns the raw variable map', () => {
    const { result } = renderHook(() => useThemeVars());
    expect(result.current['--c-page']).toBe('#fafafa');
    act(() => usePreferencesStore.setState({ settings: { ...DEFAULT_SETTINGS, highContrast: true } }));
    expect(result.current['--c-page']).toBe('#ffffff');
  });

  it('returns a style object carrying the CSS variables', () => {
    const { result } = renderHook(() => useThemeVarsStyle());
    expect(result.current).toBeDefined();
    const first = result.current;
    act(() => usePreferencesStore.setState({ settings: { ...DEFAULT_SETTINGS, textSize: 'extraLarge' } }));
    expect(result.current).not.toBe(first);
  });
});
