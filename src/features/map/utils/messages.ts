/** Messages between the React side and the Leaflet page (JSON strings, validated on both ends). */

export interface MapPin {
    id: string;
    latitude: number;
    longitude: number;
    /** Text inside the pin, e.g. "349 kr". */
    label: string;
}

export interface MapUser {
    latitude: number;
    longitude: number;
}

export type MapIncoming =
    | { type: 'ready' }
    | { type: 'error' }
    | { type: 'tiles' }
    | { type: 'tap' }
    | { type: 'pin'; id: string }
    | { type: 'move'; latitude: number; longitude: number; zoom: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 18;
const MAX_ID_LENGTH = 64;

export const deltaToZoom = (latitudeDelta: number): number => {
    const zoom = Math.round(Math.log2(360 / latitudeDelta));
    return Math.min(Math.max(Number.isFinite(zoom) ? zoom : 14, MIN_ZOOM), MAX_ZOOM);
};

export const zoomToDeltas = (zoom: number): { latitudeDelta: number; longitudeDelta: number } => {
    const latitudeDelta = 360 / Math.pow(2, zoom);
    return { latitudeDelta, longitudeDelta: latitudeDelta };
};

const isCoordinate = (lat: unknown, lng: unknown): lat is number =>
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180;

/** Parses and validates a raw message from the map page. Returns null for anything unexpected. */
export const parseMapMessage = (raw: unknown): MapIncoming | null => {
    if (typeof raw !== 'string' || raw.length > 2000) return null;
    let data: unknown;
    try {
        data = JSON.parse(raw);
    } catch {
        return null;
    }
    if (typeof data !== 'object' || data === null) return null;
    const m = data as Record<string, unknown>;
    switch (m.type) {
        case 'ready':
            return { type: 'ready' };
        case 'error':
            return { type: 'error' };
        case 'tiles':
            return { type: 'tiles' };
        case 'tap':
            return { type: 'tap' };
        case 'pin':
            return typeof m.id === 'string' && m.id.length > 0 && m.id.length <= MAX_ID_LENGTH
                ? { type: 'pin', id: m.id }
                : null;
        case 'move': {
            const { latitude, longitude, zoom } = m;
            if (!isCoordinate(latitude, longitude)) return null;
            if (typeof zoom !== 'number' || !Number.isFinite(zoom) || zoom < 0 || zoom > 22) return null;
            return { type: 'move', latitude: latitude as number, longitude: longitude as number, zoom };
        }
        default:
            return null;
    }
};

/** JSON for the host -> page direction. Pins with invalid coordinates are dropped. */
export const serializeState = (state: {
    pins: MapPin[];
    selectedId: string | null;
    user: MapUser | null;
    accuracy: number | null;
}): string =>
    JSON.stringify({
        type: 'state',
        pins: state.pins
            .filter((p) => isCoordinate(p.latitude, p.longitude))
            .map((p) => ({ id: p.id, latitude: p.latitude, longitude: p.longitude, label: p.label })),
        selectedId: state.selectedId,
        user: state.user && isCoordinate(state.user.latitude, state.user.longitude) ? state.user : null,
        accuracy: typeof state.accuracy === 'number' && Number.isFinite(state.accuracy) ? state.accuracy : null,
    });

export const serializeView = (view: { latitude: number; longitude: number; zoom: number }): string =>
    JSON.stringify({ type: 'view', latitude: view.latitude, longitude: view.longitude, zoom: view.zoom });
