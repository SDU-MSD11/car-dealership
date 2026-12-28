import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import { CARS } from '../../../../__mocks__/carFixtures';
import { CarPreviewList, DEFAULT_FILTERS, useCarStore } from '@/features/cars';

describe('CarPreviewList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCarStore.setState({
      cars: CARS,
      status: 'ready',
      error: null,
      query: '',
      filters: DEFAULT_FILTERS,
      selectedCarId: null,
    });
  });

  it('shows the first 3 cars and a view more button', () => {
    const { getByText, queryByText, getByTestId } = render(<CarPreviewList />);

    expect(getByText('Toyota Yaris')).toBeTruthy();
    expect(getByText('Kia Niro')).toBeTruthy();
    expect(getByText('Fiat 500')).toBeTruthy();
    expect(queryByText('Honda Civic')).toBeNull();
    expect(getByTestId('view-more-results')).toBeTruthy();
  });

  it('hides the view more button when everything is shown', () => {
    useCarStore.setState({ cars: CARS.slice(0, 3) });
    const { queryByTestId } = render(<CarPreviewList />);
    expect(queryByTestId('view-more-results')).toBeNull();
  });

  it('opens the full list', () => {
    const { getByTestId } = render(<CarPreviewList />);
    fireEvent.press(getByTestId('view-more-results'));
    expect(router.push).toHaveBeenCalledWith('/home/full-car-list');
  });

  it('opens car details for a card', () => {
    const { getByTestId } = render(<CarPreviewList />);
    fireEvent.press(getByTestId('car-card-c2'));
    expect(router.push).toHaveBeenCalledWith('/home/car-details?id=c2');
  });

  it('puts the selected car first', () => {
    useCarStore.setState({ selectedCarId: 'c5' });
    const { getAllByText } = render(<CarPreviewList />);
    expect(getAllByText('View car')).toHaveLength(3);
    expect(getAllByText(/^(BMW i3|Toyota Yaris|Kia Niro)$/).map((n) => n.props.children)).toEqual(['BMW i3', 'Toyota Yaris', 'Kia Niro']);
  });

  it('shows a loading state while there are no cars yet', () => {
    useCarStore.setState({ cars: [], status: 'loading' });
    const { getByText } = render(<CarPreviewList />);
    expect(getByText('Finding cars near you')).toBeTruthy();
  });
});
