import * as settings from '@/features/settings';

describe('features/settings barrel', () => {
  it('exports the public API', () => {
    expect(settings.SettingsView).toBeDefined();
    expect(settings.DeleteAccountSheet).toBeDefined();
    expect(settings.TEXT_SIZE_OPTIONS.map((o) => o.value)).toEqual(['normal', 'large', 'extraLarge']);
  });
});
