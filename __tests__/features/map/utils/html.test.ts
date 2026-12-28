import { FALLBACK_REGION } from '@/features/map/store/useMapStore';

jest.mock('expo-location', () => ({}));
import { buildMapHtml, toneTables } from '@/features/map/utils/html';

describe('buildMapHtml', () => {
  it('centres on the region and keeps OpenStreetMap attribution visible', () => {
    const html = buildMapHtml({ region: FALLBACK_REGION });
    expect(html).toContain('setView([55.6831, 12.5716], 14)');
    expect(html).toContain('OpenStreetMap');
    expect(html).toContain("L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map)");
    expect(html).toContain('target=\\"_blank\\"'); // the credit opens in a new tab (escaped inside the script string)
    expect(html).not.toContain('display:none');
  });

  it('only interpolates numbers, even from corrupted regions', () => {
    const html = buildMapHtml({
      region: { latitude: '1);alert(1);//' as never, longitude: NaN, latitudeDelta: 0.03, longitudeDelta: 0.03 },
      attributionInset: '9;}</style><script>x' as never,
    });
    expect(html).not.toContain('alert(1)');
    expect(html).not.toContain('</style><script>x');
    expect(html).toContain('setView([55.6831, 12.5716]');
  });

  it('toggles the zoom control and reserves room under the attribution', () => {
    expect(buildMapHtml({ region: FALLBACK_REGION, zoomControl: true })).toContain('zoomControl: true');
    expect(buildMapHtml({ region: FALLBACK_REGION })).toContain('zoomControl: false');
    expect(buildMapHtml({ region: FALLBACK_REGION, attributionInset: 28 })).toContain('.leaflet-bottom{bottom:28px;}');
  });

  it('tells the host when tiles load again after an error report', () => {
    const html = buildMapHtml({ region: FALLBACK_REGION });
    expect(html).toContain("if (failed === 6) { reported = true; post({ type: 'error' }); }");
    expect(html).toContain("if (reported) { reported = false; post({ type: 'tiles' }); }");
  });

  it('renders pins with textContent, never innerHTML, and reports a missing Leaflet', () => {
    const html = buildMapHtml({ region: FALLBACK_REGION });
    expect(html).toContain('el.textContent');
    expect(html).not.toContain('innerHTML');
    expect(html).toContain("typeof L === 'undefined'");
  });

  it('only listens to messages from its parent window', () => {
    expect(buildMapHtml({ region: FALLBACK_REGION })).toContain('e.source !== window.parent');
  });

  it('restricts what the page may load', () => {
    const html = buildMapHtml({ region: FALLBACK_REGION });
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("connect-src 'none'");
  });

  it('uses the configured tile source in the layer and in the CSP, escaped', () => {
    const html = buildMapHtml({
      region: FALLBACK_REGION,
      tiles: { url: 'https://tiles.example.com/{z}/{x}/{y}.png', attributionHtml: 'Acme &lt;/script&gt;', cspSource: 'https://tiles.example.com' },
    });
    expect(html).toContain('L.tileLayer("https://tiles.example.com/{z}/{x}/{y}.png"');
    expect(html).toContain('img-src https://tiles.example.com data:');
    expect(html).not.toContain('img-src https: ');
    expect(html).not.toContain('tile.openstreetmap.org');
    expect(html).toContain('<meta name="referrer" content="origin" />');
  });

  it('defaults to OpenStreetMap tiles and its CSP source', () => {
    const html = buildMapHtml({ region: FALLBACK_REGION });
    expect(html).toContain('"https://tile.openstreetmap.org/{z}/{x}/{y}.png"');
    expect(html).toContain('img-src https://tile.openstreetmap.org data:');
  });

  it('reads the tile source from the EXPO_PUBLIC_MAP_TILE_* environment', () => {
    process.env.EXPO_PUBLIC_MAP_TILE_URL = 'https://tiles.example.com/{z}/{x}/{y}.png';
    process.env.EXPO_PUBLIC_MAP_TILE_ATTRIBUTION = '</script><b>x';
    try {
      const html = buildMapHtml({ region: FALLBACK_REGION });
      expect(html).toContain('https://tiles.example.com/{z}/{x}/{y}.png');
      expect(html).not.toContain('</script><b>x');
    } finally {
      delete process.env.EXPO_PUBLIC_MAP_TILE_URL;
      delete process.env.EXPO_PUBLIC_MAP_TILE_ATTRIBUTION;
    }
  });
});

describe('toneTables', () => {
  it('maps white roads to white and land to the muted mauve', () => {
    const { r, g, b } = toneTables();
    const last = (t: string) => Number(t.split(' ').pop());
    expect([last(r), last(g), last(b)]).toEqual([1, 1, 1]);
    const land = (t: string) => Number(t.split(' ')[Math.round(0.949 * 63)]);
    expect(Math.round(land(r) * 255)).toBeGreaterThanOrEqual(0xe5);
    expect(Math.round(land(r) * 255)).toBeLessThanOrEqual(0xec);
    expect(land(b)).toBeGreaterThan(land(g));
  });

  it('samples 64 values per channel', () => {
    const { r } = toneTables();
    expect(r.split(' ')).toHaveLength(64);
  });
});
