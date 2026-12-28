import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useMapStore } from '../store/useMapStore';
import type { MapRegion } from '../store/useMapStore';
import { buildMapHtml } from '../utils/html';
import { deltaToZoom, parseMapMessage, serializeState, serializeView, zoomToDeltas } from '../utils/messages';
import type { MapPin } from '../utils/messages';
import { MapFrame } from './MapFrame';
import type { MapFrameHandle } from './mapFrameTypes';

export interface DealershipMapProps {
    pins?: MapPin[];
    selectedId?: string | null;
    onSelectPin?: (id: string) => void;
    /** Tap on the map itself (not a pin, not a drag). */
    onPressMap?: () => void;
    /** Zoom buttons (expanded map). */
    zoomControl?: boolean;
    /** Pixels kept free under the attribution when something overlaps the map bottom. */
    attributionInset?: number;
    className?: string;
    /** Layout only (e.g. an explicit height). */
    style?: StyleProp<ViewStyle>;
}

const regionKey = (r: Pick<MapRegion, 'latitude' | 'longitude' | 'latitudeDelta'>): string =>
    `${r.latitude.toFixed(6)}|${r.longitude.toFixed(6)}|${deltaToZoom(r.latitudeDelta)}`;

/** Pannable Leaflet map in the design's muted colours. It never blocks the screen: if tiles or the script cannot load, a note replaces it. */
const NO_PINS: MapPin[] = [];

export const DealershipMap = ({
    pins = NO_PINS,
    selectedId = null,
    onSelectPin,
    onPressMap,
    zoomControl = false,
    attributionInset = 0,
    className = 'flex-1',
    style,
}: DealershipMapProps) => {
    const region = useMapStore((s) => s.region);
    const accuracy = useMapStore((s) => s.accuracy);
    const userLocation = useMapStore((s) => s.userLocation);
    const setRegion = useMapStore((s) => s.setRegion);
    const requestLocation = useMapStore((s) => s.requestLocation);
    // Counts "ready" messages: the page announces itself again after the WebView process was killed and reloaded.
    const [readyCount, setReadyCount] = useState(0);
    const ready = readyCount > 0;
    const [failed, setFailed] = useState(false);
    const frame = useRef<MapFrameHandle | null>(null);
    const lastKey = useRef<string | null>(null);
    const regionRef = useRef(region);
    regionRef.current = region;
    const handlers = useRef({ onSelectPin, onPressMap });
    handlers.current = { onSelectPin, onPressMap };

    useEffect(() => {
        void requestLocation();
    }, [requestLocation]);

    // The page is built once from the region at mount; later changes arrive as messages so panning never reloads it.
    const html = useMemo(
        () => buildMapHtml({ region: regionRef.current, zoomControl, attributionInset }),
        [zoomControl, attributionInset],
    );

    useEffect(() => {
        if (!ready) return;
        frame.current?.post(serializeState({ pins, selectedId, user: userLocation, accuracy }));
    }, [readyCount, ready, pins, selectedId, userLocation, accuracy]);

    // Recentre when another screen (or "Near me") changed the shared region.
    useEffect(() => {
        if (!ready) return;
        const key = regionKey(region);
        if (key !== lastKey.current) {
            lastKey.current = key;
            frame.current?.post(
                serializeView({ latitude: region.latitude, longitude: region.longitude, zoom: deltaToZoom(region.latitudeDelta) }),
            );
        }
    }, [ready, region]);

    // A reloaded page starts from the region it was built with, so send the current one again.
    useEffect(() => {
        if (readyCount < 2) return;
        const current = regionRef.current;
        lastKey.current = regionKey(current);
        frame.current?.post(
            serializeView({ latitude: current.latitude, longitude: current.longitude, zoom: deltaToZoom(current.latitudeDelta) }),
        );
    }, [readyCount]);

    const handleMessage = useCallback(
        (raw: string) => {
            const message = parseMapMessage(raw);
            if (!message) return;
            switch (message.type) {
                case 'ready':
                    lastKey.current = regionKey(regionRef.current);
                    setReadyCount((n) => n + 1);
                    break;
                case 'error':
                    setFailed(true);
                    break;
                case 'tiles':
                    setFailed(false); // tiles load again: the note must not stay on top of a working map
                    break;
                case 'pin':
                    handlers.current.onSelectPin?.(message.id);
                    break;
                case 'tap':
                    handlers.current.onPressMap?.();
                    break;
                case 'move': {
                    const next: MapRegion = {
                        latitude: message.latitude,
                        longitude: message.longitude,
                        ...zoomToDeltas(Math.round(message.zoom)),
                    };
                    // Ignore echoes of the view we just applied.
                    const key = regionKey(next);
                    if (key === lastKey.current) break;
                    lastKey.current = key;
                    setRegion(next);
                    break;
                }
            }
        },
        [setRegion],
    );

    return (
        <View className={`${className} overflow-hidden bg-map-land`.trim()} style={style}>
            <MapFrame
                ref={frame}
                testID="dealership-map"
                className="flex-1"
                html={html}
                onMessage={handleMessage}
                onFailure={() => setFailed(true)}
            />
            {failed ? (
                <View
                    testID="map-unavailable"
                    accessibilityRole="alert"
                    className="absolute inset-0 items-center justify-center bg-map-land px-6"
                >
                    <AppText variant="bodyStrong" className="text-center">
                        The map is not available right now
                    </AppText>
                    <AppText variant="small" tone="soft" className="mt-1 text-center">
                        The list of cars below still works.
                    </AppText>
                </View>
            ) : null}
        </View>
    );
};
