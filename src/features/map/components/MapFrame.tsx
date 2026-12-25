import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import type { MapFrameHandle, MapFrameProps } from './mapFrameTypes';

const COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

/**
 * Tile servers (OpenStreetMap's policy) want an identifiable client: a User-Agent that names the app and a Referer.
 * The page is loaded with this base URL so its tile requests carry it as the Referer. Set EXPO_PUBLIC_MAP_REFERER
 * to a site you control for a real deployment.
 */
export const MAP_USER_AGENT_NAME = 'CarDealershipApp/1.0';
export const DEFAULT_MAP_BASE_URL = 'https://car-dealership.example/';

const resolveBaseUrl = (): string => {
    const raw = process.env.EXPO_PUBLIC_MAP_REFERER?.trim();
    if (raw && /^https:\/\/[A-Za-z0-9.-]+(:\d{1,5})?(\/[A-Za-z0-9._~\-/]*)?$/.test(raw)) return raw.endsWith('/') ? raw : `${raw}/`;
    return DEFAULT_MAP_BASE_URL;
};

/** Native: the Leaflet page in a WebView. */
export const MapFrame = forwardRef<MapFrameHandle, MapFrameProps>(({ html, onMessage, onFailure, testID, className }, ref) => {
    const webView = useRef<WebView | null>(null);
    const baseUrl = resolveBaseUrl();
    // The page lost its WebView process (OS memory pressure). Reloading a dead Android WebView does not bring it back,
    // so it is mounted again under a new key; the fresh page announces itself with "ready" again.
    const [instance, setInstance] = useState(0);
    const remount = () => setInstance((n) => n + 1);

    useImperativeHandle(ref, () => ({
        post: (message: string) => {
            webView.current?.injectJavaScript(`window.__host(${JSON.stringify(message)});true;`);
        },
    }));

    return (
        <WebView
            key={instance}
            ref={webView}
            testID={testID}
            className={className}
            originWhitelist={['about:*', 'data:*', `${baseUrl}*`]}
            source={{ html, baseUrl }}
            applicationNameForUserAgent={MAP_USER_AGENT_NAME}
            onContentProcessDidTerminate={remount}
            onRenderProcessGone={remount}
            javaScriptEnabled
            setSupportMultipleWindows={false}
            onMessage={(event) => onMessage(event.nativeEvent.data)}
            onError={onFailure}
            onShouldStartLoadWithRequest={(request) => {
                // The page never navigates; the attribution link opens in the browser.
                if (request.url.startsWith(COPYRIGHT_URL)) {
                    void Linking.openURL(COPYRIGHT_URL);
                    return false;
                }
                return request.url === baseUrl || request.url.startsWith('about:') || request.url.startsWith('data:');
            }}
        />
    );
});
MapFrame.displayName = 'MapFrame';
