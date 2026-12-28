/** Map tile source for the Leaflet page. OpenStreetMap by default, configurable (https only). */

export interface TileConfig {
    /** Leaflet URL template, e.g. https://tile.openstreetmap.org/{z}/{x}/{y}.png */
    url: string;
    /** Attribution as HTML for Leaflet (generated from plain text when it comes from the environment). */
    attributionHtml: string;
    /** Origin (with a wildcard subdomain for `{s}.`) to allow in the page's CSP img-src. */
    cspSource: string;
}

export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION_HTML =
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';
const MAX_URL_LENGTH = 300;
const MAX_ATTRIBUTION_LENGTH = 200;

export const escapeHtml = (text: string): string =>
    text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/** Safe to place inside an inline <script>: JSON string with characters that could end the script or the line escaped. */
export const toScriptString = (value: string): string =>
    JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');

/** Returns the CSP source for a tile URL template, or null when the template is not acceptable. */
const parseTileUrl = (raw: string): { url: string; cspSource: string } | null => {
    const value = raw.trim();
    if (!value || value.length > MAX_URL_LENGTH) return null;
    if (!/^https:\/\/[A-Za-z0-9.\-{}:/_~%@+=?&,;!*()]+$/.test(value)) return null; // no quotes, spaces, <, >, backslashes
    if (!value.includes('{z}') || !value.includes('{x}') || !value.includes('{y}')) return null;
    const match = /^https:\/\/((?:\{s\}\.)?[A-Za-z0-9.-]+)(:\d{1,5})?(?:\/|$)/.exec(value);
    if (!match) return null;
    const host = match[1].replace(/^\{s\}\./, '*.');
    if (host.includes('{') || host.includes('}') || host.startsWith('.') || host.includes('..')) return null;
    return { url: value, cspSource: `https://${host}${match[2] ?? ''}` };
};

const OSM: TileConfig = { url: OSM_TILE_URL, attributionHtml: OSM_ATTRIBUTION_HTML, cspSource: 'https://tile.openstreetmap.org' };

/**
 * Reads EXPO_PUBLIC_MAP_TILE_URL / EXPO_PUBLIC_MAP_TILE_ATTRIBUTION. An invalid URL (not https, no {z}/{x}/{y}, odd
 * characters) falls back to OpenStreetMap, and a custom URL without an attribution gets a neutral one.
 */
export const resolveTileConfig = (
    env: { url?: string; attribution?: string } = {
        url: process.env.EXPO_PUBLIC_MAP_TILE_URL,
        attribution: process.env.EXPO_PUBLIC_MAP_TILE_ATTRIBUTION,
    },
): TileConfig => {
    if (!env.url?.trim()) return OSM;
    const parsed = parseTileUrl(env.url);
    if (!parsed) return OSM;
    const text = env.attribution?.trim().slice(0, MAX_ATTRIBUTION_LENGTH);
    return { ...parsed, attributionHtml: text ? escapeHtml(text) : 'Map data' };
};
