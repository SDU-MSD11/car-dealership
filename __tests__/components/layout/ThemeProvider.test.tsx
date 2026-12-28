import { act, render } from '@testing-library/react-native';
import { Platform, Text } from 'react-native';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { DEFAULT_SETTINGS, usePreferencesStore } from '@/store/usePreferencesStore';

describe('ThemeProvider', () => {
  beforeEach(() => {
    usePreferencesStore.setState({ settings: DEFAULT_SETTINGS });
  });

  it('renders children', () => {
    const { getByText } = render(
      <ThemeProvider>
        <Text>child</Text>
      </ThemeProvider>,
    );
    expect(getByText('child')).toBeTruthy();
  });

  it('mirrors the variables onto <html> on web and updates with the preferences', () => {
    const original = Platform.OS;
    Platform.OS = 'web';
    const setProperty = jest.fn();
    (globalThis as unknown as { document: unknown }).document = { documentElement: { style: { setProperty } } };

    render(
      <ThemeProvider>
        <Text>child</Text>
      </ThemeProvider>,
    );
    expect(setProperty).toHaveBeenCalledWith('--c-page', '#fafafa');
    expect(setProperty).toHaveBeenCalledWith('--fs-body', '16px');

    act(() => usePreferencesStore.setState({ settings: { ...DEFAULT_SETTINGS, textSize: 'extraLarge', highContrast: true } }));
    expect(setProperty).toHaveBeenCalledWith('--fs-body', '21px');
    expect(setProperty).toHaveBeenCalledWith('--c-ink-soft', '#000000');

    delete (globalThis as unknown as { document?: unknown }).document;
    Platform.OS = original;
  });
});
