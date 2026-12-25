import { create } from 'zustand';
import * as Location from 'expo-location';

export interface MapRegion {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
}

export type MapPermissionStatus = 'undetermined' | 'granted' | 'denied';

export const FALLBACK_REGION: MapRegion = {
    // Israels Plads, the same origin the server uses when no location is sent.
    latitude: 55.6831,
    longitude: 12.5716,
    latitudeDelta: 0.03,
    longitudeDelta: 0.03,
};

export interface UserLocation {
    latitude: number;
    longitude: number;
}

interface MapState {
    region: MapRegion;
    accuracy: number | null;
    /** The user's last known position (null until a fix was granted). */
    userLocation: UserLocation | null;
    permissionStatus: MapPermissionStatus;
    isLoading: boolean;
    error: string | null;
    requestLocation: () => Promise<void>;
    /** "Near me": takes a fresh fix and recentres on it. Resolves with the position, or null (denied, offline) after recentring on the fallback. */
    locate: () => Promise<UserLocation | null>;
    setRegion: (region: MapRegion) => void;
}

export const useMapStore = create<MapState>()((set, get) => ({
    region: FALLBACK_REGION,
    accuracy: null,
    userLocation: null,
    permissionStatus: 'undetermined',
    isLoading: false,
    error: null,
    requestLocation: async () => {
        // Fetch only once per session: later mounts must never clobber
        // a viewport the user already panned or zoomed.
        if (get().isLoading || get().permissionStatus !== 'undetermined') {
            return;
        }
        set({ isLoading: true, error: null });
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                set({ permissionStatus: 'denied', isLoading: false });
                return;
            }
            const position = await Location.getCurrentPositionAsync({});
            set({
                region: {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    latitudeDelta: 0.03,
                    longitudeDelta: 0.03,
                },
                userLocation: { latitude: position.coords.latitude, longitude: position.coords.longitude },
                accuracy: position.coords.accuracy ?? null,
                permissionStatus: 'granted',
                isLoading: false,
            });
        } catch {
            set({ error: 'Could not fetch your location.', isLoading: false });
        }
    },
    locate: async () => {
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                set({ permissionStatus: 'denied', region: FALLBACK_REGION });
                return null;
            }
            const position = await Location.getCurrentPositionAsync({});
            const userLocation = { latitude: position.coords.latitude, longitude: position.coords.longitude };
            set({
                region: { ...userLocation, latitudeDelta: 0.03, longitudeDelta: 0.03 },
                userLocation,
                accuracy: position.coords.accuracy ?? null,
                permissionStatus: 'granted',
                error: null,
            });
            return userLocation;
        } catch {
            set({ error: 'Could not fetch your location.' });
            return null;
        }
    },
    setRegion: (region) => set({ region }),
}));
