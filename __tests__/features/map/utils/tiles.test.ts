import { escapeHtml, OSM_ATTRIBUTION_HTML, OSM_TILE_URL, resolveTileConfig, toScriptString } from '@/features/map/utils/tiles';

describe('resolveTileConfig', () => {
  it('defaults to OpenStreetMap', () => {
    expect(resolveTileConfig({})).toMatchObject({ url: OSM_TILE_URL, attributionHtml: OSM_ATTRIBUTION_HTML, cspSource: 'https://tile.openstreetmap.org' });
    expect(resolveTileConfig({ url: '   ' }).url).toBe(OSM_TILE_URL);
  });

  it('accepts an https template and escapes a plain-text attribution', () => {
    const config = resolveTileConfig({ url: 'https://tiles.example.com:8443/{z}/{x}/{y}.png?key=abc', attribution: 'Maps <b>by</b> "Acme" & co' });
    expect(config.url).toBe('https://tiles.example.com:8443/{z}/{x}/{y}.png?key=abc');
    expect(config.cspSource).toBe('https://tiles.example.com:8443');
    expect(config.attributionHtml).toBe('Maps &lt;b&gt;by&lt;/b&gt; &quot;Acme&quot; &amp; co');
  });

  it('turns a {s} subdomain into a CSP wildcard', () => {
    expect(resolveTileConfig({ url: 'https://{s}.tiles.example.com/{z}/{x}/{y}.png' }).cspSource).toBe('https://*.tiles.example.com');
  });

  it.each([
    'http://tiles.example.com/{z}/{x}/{y}.png',
    'javascript:alert(1)',
    'https://tiles.example.com/{z}/{x}.png',
    'https://tiles.example.com/{z}/{x}/{y}.png"><script>x</script>',
    "https://tiles.example.com/{z}/{x}/{y}.png';alert(1);//",
    'https://tiles.example.com/ x/{z}/{x}/{y}.png',
    'https://x.{s}.example.com/{z}/{x}/{y}.png',
    `https://tiles.example.com/${'a'.repeat(400)}/{z}/{x}/{y}.png`,
  ])('rejects %s and falls back to OpenStreetMap', (url) => {
    expect(resolveTileConfig({ url, attribution: 'x' }).url).toBe(OSM_TILE_URL);
  });
});

describe('escaping helpers', () => {
  it('escapes HTML', () => expect(escapeHtml(`<a href="x">'&`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;'));
  it('makes strings safe inside an inline script', () => {
    const out = toScriptString('</script><!--\u2028&');
    expect(out).not.toContain('<');
    expect(out).not.toContain('\u2028');
    expect(JSON.parse(out)).toBe('</script><!--\u2028&');
  });
});
