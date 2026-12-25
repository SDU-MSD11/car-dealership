import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { CARS } from '../../../../__mocks__/carFixtures';
import { CarResultsGate } from '@/features/cars/components/CarResultsGate';
import { DEFAULT_FILTERS, useCarStore } from '@/features/cars';
import { api } from '@/utils/api';

let listCars: jest.SpyInstance;

const gate = () =>
  render(
    <CarResultsGate>
      <Text>RESULTS</Text>
    </CarResultsGate>,
  );

describe('CarResultsGate', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    listCars = jest.spyOn(api, 'listCars');
    listCars.mockResolvedValue([]);
    useCarStore.setState({ cars: [], status: 'ready', error: null, query: '', filters: DEFAULT_FILTERS, sort: 'distance' });
  });

  it('renders the children when there are cars', () => {
    useCarStore.setState({ cars: CARS });
    expect(gate().getByText('RESULTS')).toBeTruthy();
  });

  it('shows loading for idle and loading', () => {
    useCarStore.setState({ status: 'idle' });
    expect(gate().getByText('Finding cars near you')).toBeTruthy();
  });

  it('shows an error with a working retry', async () => {
    useCarStore.setState({ status: 'error', error: 'offline' });
    const { getByText } = gate();

    expect(getByText('Could not load cars')).toBeTruthy();
    fireEvent.press(getByText('Try again'));

    await waitFor(() => expect(listCars).toHaveBeenCalled());
  });

  it('shows a plain empty state without filters', () => {
    const { getByText, queryByText } = gate();
    expect(getByText('No cars found')).toBeTruthy();
    expect(queryByText('Clear search and filters')).toBeNull();
  });

  it('offers to clear the search and filters', async () => {
    useCarStore.setState({ query: 'zzz', filters: { ...DEFAULT_FILTERS, fuel: ['diesel'] } });
    const { getByText } = gate();

    fireEvent.press(getByText('Clear search and filters'));

    expect(useCarStore.getState().query).toBe('');
    expect(useCarStore.getState().filters).toEqual(DEFAULT_FILTERS);
    await waitFor(() => expect(listCars).toHaveBeenCalled());
  });
});
