import type { MapRegion } from '../store/useMapStore';
import { deltaToZoom } from './messages';
import { resolveTileConfig, toScriptString } from './tiles';
import type { TileConfig } from './tiles';

export interface MapPageOptions {
    region: MapRegion;
    /** Leaflet zoom buttons (expanded map). */
    zoomControl?: boolean;
    /** Pixels kept free under the attribution (the home sheet overlaps the map bottom). */
    attributionInset?: number;
    /** Tile source; defaults to the EXPO_PUBLIC_MAP_TILE_* environment (OpenStreetMap when unset). */
    tiles?: TileConfig;
}

/** Only ever interpolate numbers into the page, never free text. */
const num = (value: number, fallback = 0): number => (Number.isFinite(value) ? value : fallback);

/** Luminance (red channel) -> colour stops that turn OpenStreetMap tiles into the muted mauve design map. */
const TONE_STOPS: [number, [number, number, number]][] = [
    [0.0, [0xb2, 0xbc, 0xcf]], // labels and outlines stay faint
    [0.6, [0xc4, 0xcd, 0xdb]],
    [0.667, [0xcb, 0xd4, 0xe1]], // water
    [0.72, [0xcd, 0xd4, 0xe0]],
    [0.78, [0xd8, 0xd3, 0xda]],
    [0.85, [0xdd, 0xd4, 0xda]], // buildings
    [0.9, [0xe2, 0xd9, 0xdf]],
    [0.949, [0xe9, 0xe3, 0xe7]], // land
    [0.96, [0xf3, 0xef, 0xf2]],
    [0.985, [0xff, 0xff, 0xff]], // roads
    [1.0, [0xff, 0xff, 0xff]],
];

const TABLE_SIZE = 64;

/** Three SVG feComponentTransfer tables (r, g, b) sampled from TONE_STOPS. */
export const toneTables = (): { r: string; g: string; b: string } => {
    const out: [number[], number[], number[]] = [[], [], []];
    for (let i = 0; i < TABLE_SIZE; i++) {
        const l = i / (TABLE_SIZE - 1);
        let k = 0;
        while (k < TONE_STOPS.length - 2 && l > TONE_STOPS[k + 1][0]) k++;
        const [l0, c0] = TONE_STOPS[k];
        const [l1, c1] = TONE_STOPS[k + 1];
        const t = Math.min(1, Math.max(0, (l - l0) / (l1 - l0)));
        for (let ch = 0; ch < 3; ch++) out[ch].push(Number(((c0[ch] + (c1[ch] - c0[ch]) * t) / 255).toFixed(4)));
    }
    return { r: out[0].join(' '), g: out[1].join(' '), b: out[2].join(' ') };
};

export const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
export const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';

/** The Leaflet page. Everything dynamic after load (pins, user dot, view) arrives as JSON messages and is rendered with textContent. */
export const buildMapHtml = ({ region, zoomControl = false, attributionInset = 0, tiles: tileConfig }: MapPageOptions): string => {
    const source = tileConfig ?? resolveTileConfig();
    const tones = toneTables();
    const lat = num(region.latitude, 55.6831);
    const lng = num(region.longitude, 12.5716);
    const zoom = deltaToZoom(num(region.latitudeDelta, 0.03));
    const inset = Math.max(0, Math.round(num(attributionInset)));
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<meta name="referrer" content="origin" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src https://unpkg.com 'unsafe-inline'; style-src https://unpkg.com 'unsafe-inline'; img-src ${source.cspSource} data:; connect-src 'none'; frame-src 'none'" />
<link rel="stylesheet" href="${LEAFLET_CSS}" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="" />
<style>
html,body,#map{height:100%;margin:0;padding:0;background:#e9e3e7;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;}
.leaflet-tile-pane{filter:url(#tone);}
.leaflet-bottom{bottom:${inset}px;}
.leaflet-control-attribution{font-size:11px;background:rgba(255,255,255,.85)!important;color:#0d070a;}
.leaflet-control-attribution a{color:#0d5fb8;}
.pin{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;box-sizing:border-box;padding:5px 12px;border-radius:999px;border:2px solid #607597;background:#fff;color:#0d070a;font-weight:700;font-size:14px;line-height:20px;cursor:pointer;pointer-events:auto;}
.pin.sel{background:#212632;color:#fff;border-color:#0087ff;}
.me{position:absolute;transform:translate(-50%,-50%);width:40px;height:40px;border-radius:50%;background:rgba(0,135,255,.2);}
.me i{position:absolute;left:11px;top:11px;width:12px;height:12px;border-radius:50%;background:#0087ff;border:3px solid #fff;box-sizing:content-box;}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="tone" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 1 0" /><feComponentTransfer><feFuncR type="table" tableValues="${tones.r}" /><feFuncG type="table" tableValues="${tones.g}" /><feFuncB type="table" tableValues="${tones.b}" /></feComponentTransfer></filter></svg>
<div id="map"></div>
<script src="${LEAFLET_JS}" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<script>
(function () {
  function post(o) {
    var s = JSON.stringify(o);
    if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(s); }
    else if (window.parent && window.parent !== window) { window.parent.postMessage(s, '*'); }
  }
  if (typeof L === 'undefined') { post({ type: 'error' }); return; }
  var map = L.map('map', { zoomControl: ${zoomControl ? 'true' : 'false'}, attributionControl: false }).setView([${lat}, ${lng}], ${zoom});
  // Bottom left, so it never sits under the "Near me" button. No prefix: Leaflet's own link has no target and would
  // navigate the iframe away on web. The OpenStreetMap credit below opens in a new tab.
  L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map);
  var tiles = L.tileLayer(${toScriptString(source.url)}, {
    maxZoom: 19,
    attribution: ${toScriptString(source.attributionHtml)}
  }).addTo(map);
  var failed = 0;
  var reported = false;
  // After an error report, the first tile that loads again tells the host the map works.
  tiles.on('tileload', function () { failed = 0; if (reported) { reported = false; post({ type: 'tiles' }); } });
  tiles.on('tileerror', function () { failed++; if (failed === 6) { reported = true; post({ type: 'error' }); } });
  var pinLayer = L.layerGroup().addTo(map);
  var userLayer = L.layerGroup().addTo(map);
  function ok(n) { return typeof n === 'number' && isFinite(n); }
  function applyState(m) {
    pinLayer.clearLayers();
    userLayer.clearLayers();
    if (Array.isArray(m.pins)) {
      m.pins.slice(0, 100).forEach(function (p) {
        if (!p || typeof p.id !== 'string' || !ok(p.latitude) || !ok(p.longitude)) return;
        var el = document.createElement('div');
        el.className = 'pin' + (p.id === m.selectedId ? ' sel' : '');
        el.textContent = String(p.label).slice(0, 16);
        var icon = L.divIcon({ html: el, className: '', iconSize: [0, 0] });
        var marker = L.marker([p.latitude, p.longitude], { icon: icon, zIndexOffset: p.id === m.selectedId ? 1000 : 0, keyboard: false });
        marker.on('click', function () { post({ type: 'pin', id: p.id }); });
        marker.addTo(pinLayer);
      });
    }
    if (m.user && ok(m.user.latitude) && ok(m.user.longitude)) {
      var me = document.createElement('div');
      me.className = 'me';
      me.appendChild(document.createElement('i'));
      L.marker([m.user.latitude, m.user.longitude], {
        icon: L.divIcon({ html: me, className: '', iconSize: [0, 0] }),
        interactive: false, keyboard: false, zIndexOffset: 500
      }).addTo(userLayer);
    }
  }
  function applyView(m) {
    if (ok(m.latitude) && ok(m.longitude) && ok(m.zoom)) {
      map.setView([m.latitude, m.longitude], Math.min(18, Math.max(1, m.zoom)), { animate: false });
    }
  }
  window.__host = function (raw) {
    var m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.type === 'state') applyState(m);
    else if (m.type === 'view') applyView(m);
  };
  window.addEventListener('message', function (e) {
    if (e.source !== window.parent || typeof e.data !== 'string') return;
    window.__host(e.data);
  });
  map.on('click', function () { post({ type: 'tap' }); });
  map.on('moveend', function () {
    var c = map.getCenter();
    post({ type: 'move', latitude: c.lat, longitude: c.lng, zoom: map.getZoom() });
  });
  post({ type: 'ready' });
})();
</script>
</body>
</html>`;
};
