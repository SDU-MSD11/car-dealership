import { act, fireEvent, render } from '@testing-library/react-native';
import { router, useFocusEffect } from 'expo-router';
import { CARS } from '../../../../../__mocks__/carFixtures';
import FullCarListScreen from '@/app/(main)/(home)/home/full-car-list';
import { DEFAULT_FILTERS, useCarStore } from '@/features/cars';
import { api } from '@/utils/api';

let listCars: jest.SpyInstance;

describe('FullCarListScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    listCars = jest.spyOn(api, 'listCars').mockResolvedValue(CARS);
    useCarStore.setState({ cars: CARS, status: 'ready', error: null, query: '', filters: DEFAULT_FILTERS, sort: 'distance', coords: null });
  });

  afterEach(async () => {
    await act(async () => {});
    listCars.mockRestore();
  });

  it('shows the title, result count and the first page of cars', () => {
    const { getByText, queryByText } = render(<FullCarListScreen />);

    expect(getByText('All cars')).toBeTruthy();
    expect(getByText('6 cars available')).toBeTruthy();
    expect(getByText('Toyota Yaris')).toBeTruthy();
    expect(getByText('Honda Civic')).toBeTruthy();
    expect(queryByText('VW Golf')).toBeNull();
  });

  it('keeps the pagination', () => {
    const { getByTestId, getByText } = render(<FullCarListScreen />);
    fireEvent.press(getByTestId('next-page'));
    expect(getByText('VW Golf')).toBeTruthy();
  });

  it('uses the singular for one car', () => {
    useCarStore.setState({ cars: [CARS[0]] });
    expect(render(<FullCarListScreen />).getByText('1 car available')).toBeTruthy();
  });

  it('opens the filters, showing how many are active', () => {
    useCarStore.setState({ filters: { ...DEFAULT_FILTERS, minSeats: 5 } });
    const { getByTestId, getByText } = render(<FullCarListScreen />);
    expect(getByText('Filters (1)')).toBeTruthy();
    fireEvent.press(getByTestId('list-filters-button'));
    expect(router.push).toHaveBeenCalledWith('/home/filter-sort');
  });

  it('goes back', () => {
    const { getByText } = render(<FullCarListScreen />);
    fireEvent.press(getByText('Back'));
    expect(router.back).toHaveBeenCalled();
  });

  it('reloads on focus', async () => {
    render(<FullCarListScreen />);
    await act(async () => {
      (useFocusEffect as jest.Mock).mock.calls[0][0]();
    });
    expect(listCars).toHaveBeenCalled();
  });

  it('shows an empty state when nothing matches', () => {
    useCarStore.setState({ cars: [], status: 'ready', filters: { ...DEFAULT_FILTERS, fuel: ['diesel'] } });
    const { getByText } = render(<FullCarListScreen />);
    expect(getByText('No cars found')).toBeTruthy();
    expect(getByText('Clear search and filters')).toBeTruthy();
  });
});
