import { act, fireEvent, render } from '@testing-library/react-native';
import { router, useFocusEffect } from 'expo-router';
import { CARS } from '../../../../../__mocks__/carFixtures';
import ExpandedMapScreen from '@/app/(main)/(home)/home/expanded-map';
import { DEFAULT_FILTERS, useCarStore } from '@/features/cars';
import { FALLBACK_REGION, useMapStore } from '@/features/map';
import { api } from '@/utils/api';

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
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

const send = (message: object) => act(() => mockFrame.props?.onMessage(JSON.stringify(message)));
let listCars: jest.SpyInstance;

describe('ExpandedMapScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    listCars = jest.spyOn(api, 'listCars').mockResolvedValue(CARS);
    useMapStore.setState({ region: FALLBACK_REGION, userLocation: null, permissionStatus: 'denied', requestLocation: jest.fn() });
    useCarStore.setState({ cars: CARS, status: 'ready', error: null, filters: DEFAULT_FILTERS, selectedCarId: null, coords: null });
  });

  afterEach(async () => {
    await act(async () => {});
    listCars.mockRestore();
  });

  it('shows the map with a title, a hint and a Back button', () => {
    const { getByText, getByTestId } = render(<ExpandedMapScreen />);

    expect(getByText('Map')).toBeTruthy();
    expect(getByTestId('dealership-map')).toBeTruthy();
    expect(getByTestId('map-hint')).toBeTruthy();
    expect(getByText('Back')).toBeTruthy();
  });

  it('shares the zoom control and every pin with the map', () => {
    render(<ExpandedMapScreen />);
    send({ type: 'ready' });

    expect(mockFrame.props?.html).toContain('zoomControl: true');
    const state = mockFrame.post.mock.calls.map(([m]) => JSON.parse(m)).find((m) => m.type === 'state');
    expect(state.pins).toHaveLength(6);
  });

  it('selects a car from its pin and offers to view it', () => {
    const { getByText, getByTestId, queryByTestId } = render(<ExpandedMapScreen />);
    expect(queryByTestId('map-view-car')).toBeNull();

    send({ type: 'pin', id: 'c2' });

    expect(getByText('Kia Niro')).toBeTruthy();
    expect(getByText('499 kr per day, 6 min walk')).toBeTruthy();
    fireEvent.press(getByTestId('map-view-car'));
    expect(router.push).toHaveBeenCalledWith('/home/car-details?id=c2');
  });

  it('goes back', () => {
    const { getByText } = render(<ExpandedMapScreen />);
    fireEvent.press(getByText('Back'));
    expect(router.back).toHaveBeenCalled();
  });

  it('reloads the cars on focus', async () => {
    render(<ExpandedMapScreen />);
    await act(async () => {
      (useFocusEffect as jest.Mock).mock.calls[0][0]();
    });
    expect(listCars).toHaveBeenCalled();
  });

  it('keeps the screen usable when the map fails', () => {
    const { getByTestId, getByText } = render(<ExpandedMapScreen />);
    send({ type: 'error' });
    expect(getByTestId('map-unavailable')).toBeTruthy();
    expect(getByText('Back')).toBeTruthy();
  });
});
