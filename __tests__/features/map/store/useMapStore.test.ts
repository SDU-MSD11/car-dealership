import * as Location from 'expo-location';
import { FALLBACK_REGION, useMapStore } from '@/features/map/store/useMapStore';

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

const mockedLocation = Location as jest.Mocked<typeof Location>;

describe('useMapStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useMapStore.setState({
      region: FALLBACK_REGION,
      accuracy: null,
      userLocation: null,
      permissionStatus: 'undetermined',
      isLoading: false,
      error: null,
    });
  });

  it('uses Israels Plads as the fallback, like the server', () => {
    expect(FALLBACK_REGION.latitude).toBe(55.6831);
    expect(FALLBACK_REGION.longitude).toBe(12.5716);
  });

  it('starts with the fallback region', () => {
    expect(useMapStore.getState().region).toEqual(FALLBACK_REGION);
    expect(useMapStore.getState().accuracy).toBeNull();
  });

  it('updates the region with setRegion', () => {
    const region = { ...FALLBACK_REGION, latitude: 55.7, longitude: 12.6 };

    useMapStore.getState().setRegion(region);

    expect(useMapStore.getState().region).toEqual(region);
  });

  it('centers on the user location when permission is granted', async () => {
    // Guard: if the expo-location mock ever stops applying, fail loudly here
    // instead of surfacing as a confusing 'undetermined' status assertion.
    expect(jest.isMockFunction(mockedLocation.requestForegroundPermissionsAsync)).toBe(true);
    mockedLocation.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
    mockedLocation.getCurrentPositionAsync.mockResolvedValue({
      coords: { latitude: 55.7, longitude: 12.6, accuracy: 20 },
    } as never);

    await useMapStore.getState().requestLocation();

    expect(useMapStore.getState().permissionStatus).toBe('granted');
    expect(useMapStore.getState().region.latitude).toBe(55.7);
    expect(useMapStore.getState().region.longitude).toBe(12.6);
    expect(useMapStore.getState().accuracy).toBe(20);
    expect(useMapStore.getState().userLocation).toEqual({ latitude: 55.7, longitude: 12.6 });
  });

  it('keeps the fallback region when permission is denied', async () => {
    // Guard: if the expo-location mock ever stops applying, fail loudly here
    // instead of surfacing as a confusing 'undetermined' status assertion.
    expect(jest.isMockFunction(mockedLocation.requestForegroundPermissionsAsync)).toBe(true);
    mockedLocation.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' } as never);

    await useMapStore.getState().requestLocation();

    expect(useMapStore.getState().permissionStatus).toBe('denied');
    expect(useMapStore.getState().region).toEqual(FALLBACK_REGION);
    expect(mockedLocation.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('does not refetch once permission is resolved', async () => {
    const zoomed = {
      ...FALLBACK_REGION,
      latitude: 55.7,
      longitude: 12.6,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
    useMapStore.setState({ region: zoomed, permissionStatus: 'granted', accuracy: 20 });

    await useMapStore.getState().requestLocation();

    expect(mockedLocation.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(mockedLocation.getCurrentPositionAsync).not.toHaveBeenCalled();
    expect(useMapStore.getState().region).toEqual(zoomed);
  });

  it('does not refetch when permission was denied', async () => {
    useMapStore.setState({ permissionStatus: 'denied' });

    await useMapStore.getState().requestLocation();

    expect(mockedLocation.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(useMapStore.getState().region).toEqual(FALLBACK_REGION);
  });

  describe('locate (Near me)', () => {
    it('recentres on a fresh fix and returns it', async () => {
      mockedLocation.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
      mockedLocation.getCurrentPositionAsync.mockResolvedValue({
        coords: { latitude: 55.69, longitude: 12.58, accuracy: 15 },
      } as never);

      const result = await useMapStore.getState().locate();

      expect(result).toEqual({ latitude: 55.69, longitude: 12.58 });
      expect(useMapStore.getState().region.latitude).toBe(55.69);
      expect(useMapStore.getState().userLocation).toEqual(result);
      expect(useMapStore.getState().permissionStatus).toBe('granted');
    });

    it('works again after the first fix (no once-per-session limit)', async () => {
      useMapStore.setState({ permissionStatus: 'granted' });
      mockedLocation.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
      mockedLocation.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 1, longitude: 2 } } as never);

      await useMapStore.getState().locate();

      expect(useMapStore.getState().userLocation).toEqual({ latitude: 1, longitude: 2 });
      expect(useMapStore.getState().accuracy).toBeNull();
    });

    it('recentres on the fallback and returns null when denied', async () => {
      useMapStore.setState({ region: { ...FALLBACK_REGION, latitude: 50 } });
      mockedLocation.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' } as never);

      const result = await useMapStore.getState().locate();

      expect(result).toBeNull();
      expect(useMapStore.getState().region).toEqual(FALLBACK_REGION);
      expect(useMapStore.getState().permissionStatus).toBe('denied');
    });

    it('returns null and sets an error when the fix fails', async () => {
      mockedLocation.requestForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' } as never);
      mockedLocation.getCurrentPositionAsync.mockRejectedValue(new Error('no gps'));

      expect(await useMapStore.getState().locate()).toBeNull();
      expect(useMapStore.getState().error).toBe('Could not fetch your location.');
    });
  });
});
