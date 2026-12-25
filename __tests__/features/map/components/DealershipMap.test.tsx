import { act, fireEvent, render } from '@testing-library/react-native';
import { FALLBACK_REGION, useMapStore } from '@/features/map';
import { DealershipMap } from '@/features/map';

const mockFrame: { props: Record<string, any> | null; post: jest.Mock } = { props: null, post: jest.fn() };

jest.mock('@/features/map/components/MapFrame', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    MapFrame: React.forwardRef((props: Record<string, unknown>, ref: React.Ref<unknown>) => {
      mockFrame.props = props;
      React.useImperativeHandle(ref, () => ({ post: mockFrame.post }));
      return <View testID={props.testID as string} />;
    }),
  };
});

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ status: 'denied' }),
  getCurrentPositionAsync: jest.fn(),
}));

const send = (message: object | string) =>
  act(() => {
    mockFrame.props?.onMessage(typeof message === 'string' ? message : JSON.stringify(message));
  });

const posted = () => mockFrame.post.mock.calls.map(([m]) => JSON.parse(m as string));

describe('DealershipMap', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFrame.props = null;
    useMapStore.setState({
      region: FALLBACK_REGION,
      accuracy: null,
      userLocation: null,
      // 'denied' keeps requestLocation() from running on mount.
      permissionStatus: 'denied',
      isLoading: false,
      error: null,
    });
  });

  it('renders the frame with a page centred on the store region', () => {
    const { getByTestId } = render(<DealershipMap />);

    expect(getByTestId('dealership-map')).toBeTruthy();
    expect(mockFrame.props?.html).toContain('55.6831');
  });

  it('does not push anything before the page is ready', () => {
    render(<DealershipMap pins={[{ id: 'a', latitude: 55, longitude: 12, label: '349 kr' }]} />);
    expect(mockFrame.post).not.toHaveBeenCalled();
  });

  it('sends pins, selection and the user position once ready, and again on change', () => {
    useMapStore.setState({ userLocation: { latitude: 55.68, longitude: 12.57 }, accuracy: 12 });
    const pins = [{ id: 'a', latitude: 55, longitude: 12, label: '349 kr' }];
    const { rerender } = render(<DealershipMap pins={pins} selectedId="a" />);

    send({ type: 'ready' });

    const state = posted().find((m) => m.type === 'state');
    expect(state).toMatchObject({ pins, selectedId: 'a', user: { latitude: 55.68, longitude: 12.57 }, accuracy: 12 });

    mockFrame.post.mockClear();
    rerender(<DealershipMap pins={pins} selectedId={null} />);
    expect(posted().find((m) => m.type === 'state')?.selectedId).toBeNull();
  });

  it('sends the state and view again every time the page says ready (WebView process restarted)', () => {
    useMapStore.setState({ userLocation: { latitude: 55.68, longitude: 12.57 } });
    const pins = [{ id: 'a', latitude: 55, longitude: 12, label: '349 kr' }];
    render(<DealershipMap pins={pins} />);
    send({ type: 'ready' });
    mockFrame.post.mockClear();

    send({ type: 'ready' });

    const messages = posted();
    expect(messages.find((m) => m.type === 'state')).toMatchObject({ pins, user: { latitude: 55.68, longitude: 12.57 } });
    expect(messages.find((m) => m.type === 'view')).toMatchObject({ latitude: 55.6831, longitude: 12.5716 });
  });

  it('syncs panning and zoom back to the store', () => {
    render(<DealershipMap />);
    send({ type: 'ready' });

    send({ type: 'move', latitude: 55.7, longitude: 12.6, zoom: 15 });

    const region = useMapStore.getState().region;
    expect(region.latitude).toBe(55.7);
    expect(region.longitude).toBe(12.6);
    expect(region.latitudeDelta).toBeCloseTo(360 / Math.pow(2, 15));
  });

  it('ignores echoes of the view it just applied', () => {
    render(<DealershipMap />);
    send({ type: 'ready' });
    const before = useMapStore.getState().region;

    send({ type: 'move', latitude: 55.6831 + 1e-9, longitude: 12.5716, zoom: 14 });

    expect(useMapStore.getState().region).toBe(before);
  });

  it('moves the page when the shared region changes elsewhere (Near me)', () => {
    render(<DealershipMap />);
    send({ type: 'ready' });
    mockFrame.post.mockClear();

    act(() => {
      useMapStore.setState({ region: { latitude: 55.7, longitude: 12.6, latitudeDelta: 0.03, longitudeDelta: 0.03 } });
    });

    expect(posted()).toEqual([{ type: 'view', latitude: 55.7, longitude: 12.6, zoom: 14 }]);
  });

  it('reports pin and map taps', () => {
    const onSelectPin = jest.fn();
    const onPressMap = jest.fn();
    render(<DealershipMap onSelectPin={onSelectPin} onPressMap={onPressMap} />);

    send({ type: 'pin', id: 'c2' });
    send({ type: 'tap' });

    expect(onSelectPin).toHaveBeenCalledWith('c2');
    expect(onPressMap).toHaveBeenCalledTimes(1);
  });

  it('ignores malformed and unexpected messages', () => {
    const onSelectPin = jest.fn();
    render(<DealershipMap onSelectPin={onSelectPin} />);
    const before = useMapStore.getState().region;

    send('not json');
    send({ type: 'pin' });
    send({ type: 'move', latitude: 'x', longitude: 1, zoom: 3 });
    send({ type: 'evil' });

    expect(onSelectPin).not.toHaveBeenCalled();
    expect(useMapStore.getState().region).toBe(before);
  });

  it('shows a note instead of the map when the page reports an error, without removing anything else', () => {
    const { getByTestId, getByText, queryByTestId } = render(<DealershipMap />);
    expect(queryByTestId('map-unavailable')).toBeNull();

    send({ type: 'error' });

    expect(getByTestId('map-unavailable')).toBeTruthy();
    expect(getByText('The list of cars below still works.')).toBeTruthy();
  });

  it('removes the note again when tiles load after an error', () => {
    const { queryByTestId } = render(<DealershipMap />);
    send({ type: 'error' });
    expect(queryByTestId('map-unavailable')).toBeTruthy();
    send({ type: 'tiles' });
    expect(queryByTestId('map-unavailable')).toBeNull();
  });

  it('shows the note when the frame itself fails', () => {
    const { getByTestId } = render(<DealershipMap />);
    act(() => mockFrame.props?.onFailure());
    expect(getByTestId('map-unavailable')).toBeTruthy();
  });

  it('asks for the location once on mount', () => {
    const requestLocation = jest.fn();
    useMapStore.setState({ requestLocation });
    render(<DealershipMap />);
    expect(requestLocation).toHaveBeenCalledTimes(1);
  });
});
