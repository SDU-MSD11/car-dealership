import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { CARS } from '../../../../../__mocks__/carFixtures';
import FilterSortScreen from '@/app/(main)/(home)/home/filter-sort';
import { DEFAULT_FILTERS, useCarStore } from '@/features/cars';
import { api } from '@/utils/api';

let listCars: jest.SpyInstance;

describe('FilterSortScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    listCars = jest.spyOn(api, 'listCars').mockResolvedValue(CARS);
    useCarStore.setState({ cars: CARS, status: 'ready', error: null, query: '', filters: DEFAULT_FILTERS, sort: 'distance', coords: null });
  });

  afterEach(async () => {
    await act(async () => {});
    listCars.mockRestore();
  });

  it('shows the controls, the result count and the footer actions', () => {
    const { getByText, getByTestId } = render(<FilterSortScreen />);

    expect(getByText('Filters')).toBeTruthy();
    expect(getByText('Sort by')).toBeTruthy();
    expect(getByText('Fuel')).toBeTruthy();
    expect(getByText('Gearbox')).toBeTruthy();
    expect(getByText('Seats')).toBeTruthy();
    expect(getByText('Price per day')).toBeTruthy();
    expect(getByText('6 cars match')).toBeTruthy();
    expect(getByTestId('show-results')).toBeTruthy();
    expect(getByText('Show 6 cars')).toBeTruthy();
  });

  it('does not reload when first shown', async () => {
    render(<FilterSortScreen />);
    await act(async () => {});
    expect(listCars).not.toHaveBeenCalled();
  });

  it('loads once when opened directly before anything was loaded', async () => {
    useCarStore.setState({ cars: [], status: 'idle' });
    const { getByText } = render(<FilterSortScreen />);

    expect(getByText('Counting cars...')).toBeTruthy();
    await waitFor(() => expect(listCars).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(getByText('6 cars match')).toBeTruthy());
  });

  it('reloads with the chosen filters and updates the count', async () => {
    listCars.mockResolvedValue([CARS[1], CARS[4]]);
    const { getByTestId, getByText } = render(<FilterSortScreen />);

    fireEvent.press(getByTestId('fuel-electric'));
    fireEvent.press(getByTestId('gearbox-automatic'));

    await waitFor(() => expect(getByText('2 cars match')).toBeTruthy());
    expect(listCars).toHaveBeenLastCalledWith({ sort: 'distance', fuel: ['electric'], transmission: 'Automatic' });
    expect(getByText('Show 2 cars')).toBeTruthy();
  });

  it('reloads when the sort changes', async () => {
    const { getByTestId } = render(<FilterSortScreen />);
    fireEvent.press(getByTestId('sort-price'));
    await waitFor(() => expect(listCars).toHaveBeenCalledWith({ sort: 'price' }));
  });

  it('says so when nothing matches', async () => {
    listCars.mockResolvedValue([]);
    const { getByTestId, getByText } = render(<FilterSortScreen />);
    fireEvent.press(getByTestId('fuel-diesel'));
    await waitFor(() => expect(getByText('No cars match these filters.')).toBeTruthy());
    expect(getByText('Show 0 cars')).toBeTruthy();
  });

  it('reports a failed count refresh', async () => {
    listCars.mockRejectedValue(new Error('offline'));
    const { getByTestId, getByText } = render(<FilterSortScreen />);
    fireEvent.press(getByTestId('seats-5+'));
    await waitFor(() => expect(getByText('Could not update the result count.')).toBeTruthy());
  });

  it('resets filters and sort, and the button is disabled when there is nothing to reset', async () => {
    const { getByTestId } = render(<FilterSortScreen />);
    expect(getByTestId('reset-filters').props.accessibilityState.disabled).toBe(true);

    fireEvent.press(getByTestId('fuel-diesel'));
    fireEvent.press(getByTestId('sort-seats'));
    await act(async () => {});
    expect(getByTestId('reset-filters').props.accessibilityState.disabled).toBe(false);

    fireEvent.press(getByTestId('reset-filters'));
    await act(async () => {});

    expect(useCarStore.getState().filters).toEqual(DEFAULT_FILTERS);
    expect(useCarStore.getState().sort).toBe('distance');
  });

  it('goes back from both buttons', () => {
    const { getByText, getByTestId } = render(<FilterSortScreen />);
    fireEvent.press(getByText('Back'));
    fireEvent.press(getByTestId('show-results'));
    expect(router.back).toHaveBeenCalledTimes(2);
  });
});
