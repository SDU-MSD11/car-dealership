import * as layout from '@/components/layout';

describe('layout barrel', () => {
  it('exports the layout components', () => {
    ['Screen', 'TabBar', 'TAB_ITEMS', 'ThemeProvider', 'SplashView'].forEach((name) =>
      expect((layout as Record<string, unknown>)[name]).toBeDefined(),
    );
  });
});
