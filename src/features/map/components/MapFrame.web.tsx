import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { View } from 'react-native';
import type { MapFrameHandle, MapFrameProps } from './mapFrameTypes';

/** Web: react-native-webview does not exist here, so the Leaflet page runs in a sandboxed iframe and talks via postMessage. */
export const MapFrame = forwardRef<MapFrameHandle, MapFrameProps>(({ html, onMessage, testID, className }, ref) => {
    const frame = useRef<HTMLIFrameElement | null>(null);

    useImperativeHandle(ref, () => ({
        post: (message: string) => {
            // The sandboxed page has an opaque origin, so '*' is the only possible target origin.
            frame.current?.contentWindow?.postMessage(message, '*');
        },
    }));

    useEffect(() => {
        const listener = (event: MessageEvent) => {
            // Only accept messages from our own iframe.
            if (!frame.current || event.source !== frame.current.contentWindow) return;
            if (typeof event.data === 'string') onMessage(event.data);
        };
        window.addEventListener('message', listener);
        return () => window.removeEventListener('message', listener);
    }, [onMessage]);

    return (
        <View testID={testID} className={className}>
            {createElement('iframe', {
                ref: frame,
                title: 'Map of cars near you',
                srcDoc: html,
                sandbox: 'allow-scripts allow-popups allow-popups-to-escape-sandbox',
                referrerPolicy: 'origin',
                style: { width: '100%', height: '100%', border: 0, display: 'block' },
            })}
        </View>
    );
});
MapFrame.displayName = 'MapFrame';
