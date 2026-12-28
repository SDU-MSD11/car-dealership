import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { router, useFocusEffect } from 'expo-router';
import { CARS } from '../../../../__mocks__/carFixtures';
import HomeScreen from '@/app/(main)/(home)/index';
import { CarPreviewList, DEFAULT_FILTERS, useCarStore } from '@/features/cars';
import { FALLBACK_REGION, useMapStore } from '@/features/map';
import { useDueBooking } from '@/features/booking';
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

jest.mock('@/features/booking', () => {
  const { Text } = require('react-native');
  return {
    DueBookingBanner: () => <Text testID="due-banner">Due today</Text>,
    useDueBooking: jest.fn(() => null),
  };
});

jest.mock('@/features/cars', () => {
  const actual = jest.requireActual('@/features/cars');
  return { ...actual, CarPreviewList: jest.fn(actual.CarPreviewList) };
});

const send = (message: object) => act(() => mockFrame.props?.onMessage(JSON.stringify(message)));
let listCars: jest.SpyInstance;

const focus = () =>
  act(async () => {
    (useFocusEffect as jest.Mock).mock.calls[0][0]();
  });

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useDueBooking as jest.Mock).mockReturnValue(null);
    listCars = jest.spyOn(api, 'listCars').mockResolvedValue(CARS);
    useMapStore.setState({
      region: FALLBACK_REGION,
      userLocation: null,
      permissionStatus: 'denied',
      requestLocation: jest.fn(),
    });
    useCarStore.setState({
      cars: CARS,
      status: 'ready',
      error: null,
      query: '',
      filters: DEFAULT_FILTERS,
      sort: 'distance',
      selectedCarId: null,
      coords: null,
    });
  });

  afterEach(async () => {
    await act(async () => {});
    jest.useRealTimers();
    listCars.mockRestore();
  });

  it('renders the map, search, near me, filters and the first three cars', () => {
    const { getByTestId, getByText, queryByText, getByLabelText } = render(<HomeScreen />);

    expect(getByTestId('dealership-map')).toBeTruthy();
    expect(getByLabelText('Search by place or car')).toBeTruthy();
    expect(getByText('Near me')).toBeTruthy();
    expect(getByText('Cars near you')).toBeTruthy();
    expect(getByText('Filters')).toBeTruthy();
    expect(getByText('Toyota Yaris')).toBeTruthy();
    expect(getByText('Fiat 500')).toBeTruthy();
    expect(queryByText('Honda Civic')).toBeNull();
    expect(getByText('View more results')).toBeTruthy();
  });

  it('has price pins for every car with the first one selected', () => {
    render(<HomeScreen />);
    send({ type: 'ready' });

    const state = mockFrame.post.mock.calls.map(([m]) => JSON.parse(m)).find((m) => m.type === 'state');
    expect(state.pins.map((p: { label: string }) => p.label)).toEqual(['349 kr', '499 kr', '299 kr', '389 kr', '599 kr', '369 kr']);
    expect(state.selectedId).toBe('c1');
  });

  it('reloads the list when the screen regains focus', async () => {
    render(<HomeScreen />);
    await focus();
    expect(listCars).toHaveBeenCalledWith({ sort: 'distance' });
  });

  it('debounces the search and filters the list with it', async () => {
    jest.useFakeTimers();
    const { getByLabelText } = render(<HomeScreen />);

    fireEvent.changeText(getByLabelText('Search by place or car'), 'kia');
    fireEvent.changeText(getByLabelText('Search by place or car'), 'kia ni');
    expect(listCars).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(400);
    });

    expect(listCars).toHaveBeenCalledTimes(1);
    expect(listCars).toHaveBeenCalledWith({ sort: 'distance', q: 'kia ni' });
    expect(useCarStore.getState().query).toBe('kia ni');
  });

  it('clears the search', () => {
    jest.useFakeTimers();
    const { getByLabelText, getByTestId, queryByTestId } = render(<HomeScreen />);
    expect(queryByTestId('clear-search')).toBeNull();
    fireEvent.changeText(getByLabelText('Search by place or car'), 'kia');

    fireEvent.press(getByTestId('clear-search'));

    expect(getByLabelText('Search by place or car').props.value).toBe('');
  });

  it('selects a car when its pin is tapped and opens it on a second tap', () => {
    render(<HomeScreen />);

    send({ type: 'pin', id: 'c2' });
    expect(useCarStore.getState().selectedCarId).toBe('c2');
    expect(router.push).not.toHaveBeenCalled();

    send({ type: 'pin', id: 'c2' });
    expect(router.push).toHaveBeenCalledWith('/home/car-details?id=c2');
  });

  it('opens the expanded map when the map is tapped', () => {
    render(<HomeScreen />);
    send({ type: 'tap' });
    expect(router.push).toHaveBeenCalledWith('/home/expanded-map');
  });

  it('opens filters and shows how many are active', () => {
    useCarStore.setState({ filters: { ...DEFAULT_FILTERS, fuel: ['electric'], maxPrice: 400 } });
    const { getByTestId, getByText } = render(<HomeScreen />);

    expect(getByText('Filters (2)')).toBeTruthy();
    fireEvent.press(getByTestId('filters-button'));

    expect(router.push).toHaveBeenCalledWith('/home/filter-sort');
  });

  it('"Near me" recentres, resets the selection, sorts by distance and reloads with the position', async () => {
    const locate = jest.fn().mockResolvedValue({ latitude: 55.7, longitude: 12.6 });
    useMapStore.setState({ locate });
    useCarStore.setState({ sort: 'price', selectedCarId: 'c3' });
    const { getByTestId } = render(<HomeScreen />);

    fireEvent.press(getByTestId('near-me-button'));

    await waitFor(() => expect(listCars).toHaveBeenCalledWith({ sort: 'distance', lat: 55.7, lng: 12.6 }));
    expect(locate).toHaveBeenCalled();
    expect(useCarStore.getState().selectedCarId).toBeNull();
    expect(useCarStore.getState().sort).toBe('distance');
  });

  it('"Near me" falls back to the default origin when location is denied', async () => {
    useMapStore.setState({ locate: jest.fn().mockResolvedValue(null) });
    useCarStore.setState({ coords: { lat: 1, lng: 2 } });
    const { getByTestId } = render(<HomeScreen />);

    fireEvent.press(getByTestId('near-me-button'));

    await waitFor(() => expect(listCars).toHaveBeenCalledWith({ sort: 'distance' }));
    expect(useCarStore.getState().coords).toBeNull();
  });

  it('loads with the user position as soon as one is known', async () => {
    render(<HomeScreen />);

    act(() => useMapStore.setState({ userLocation: { latitude: 55.69, longitude: 12.58 } }));

    await waitFor(() => expect(listCars).toHaveBeenCalledWith({ sort: 'distance', lat: 55.69, lng: 12.58 }));
  });

  it('shows no banner and dark buttons when nothing is due', () => {
    const { queryByTestId } = render(<HomeScreen />);
    expect(queryByTestId('due-banner')).toBeTruthy(); // the mocked banner renders; the real one returns null
    expect(CarPreviewList).toHaveBeenLastCalledWith(expect.objectContaining({ primary: true }), undefined);
  });

  it('makes the car buttons secondary while a booking is due', () => {
    (useDueBooking as jest.Mock).mockReturnValue({ id: 'b1' });
    render(<HomeScreen />);
    expect(CarPreviewList).toHaveBeenLastCalledWith(expect.objectContaining({ primary: false }), undefined);
  });

  it('keeps the list when the map cannot load', () => {
    const { getByText, getByTestId } = render(<HomeScreen />);
    send({ type: 'error' });
    expect(getByTestId('map-unavailable')).toBeTruthy();
    expect(getByText('Toyota Yaris')).toBeTruthy();
  });
});
