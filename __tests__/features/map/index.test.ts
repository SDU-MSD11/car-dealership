jest.mock('react-native-webview', () => ({ __esModule: true, WebView: () => null }));

import * as map from '@/features/map';

describe('map public exports', () => {
  it('exports the map component and store', () => {
    expect(map.DealershipMap).toEqual(expect.any(Function));
    expect(map.useMapStore).toEqual(expect.any(Function));
    expect(map.FALLBACK_REGION).toBeDefined();
  });

  it('no longer exports the old map card', () => {
    expect((map as Record<string, unknown>).MapCard).toBeUndefined();
  });
});
