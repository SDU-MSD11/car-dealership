import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import { CARS } from '../../../../__mocks__/carFixtures';
import { CarPaginatedList, DEFAULT_FILTERS, useCarStore } from '@/features/cars';

describe('CarPaginatedList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCarStore.setState({ cars: CARS, status: 'ready', error: null, query: '', filters: DEFAULT_FILTERS });
  });

  it('shows only the first page', () => {
    const { getByText, queryByText, getByTestId } = render(<CarPaginatedList pageSize={4} />);

    expect(getByText('Toyota Yaris')).toBeTruthy();
    expect(getByText('Honda Civic')).toBeTruthy();
    expect(queryByText('BMW i3')).toBeNull();
    expect(getByTestId('page-indicator').props.children.join('')).toBe('Page 1 of 2');
  });

  it('moves between pages with Next and Prev', () => {
    const { getByTestId, getByText, queryByText } = render(<CarPaginatedList pageSize={4} />);

    fireEvent.press(getByTestId('next-page'));
    expect(getByText('BMW i3')).toBeTruthy();
    expect(getByText('VW Golf')).toBeTruthy();
    expect(queryByText('Toyota Yaris')).toBeNull();

    fireEvent.press(getByTestId('prev-page'));
    expect(getByText('Toyota Yaris')).toBeTruthy();
  });

  it('jumps to a page number', () => {
    const { getByTestId, getByText } = render(<CarPaginatedList pageSize={2} />);
    fireEvent.press(getByTestId('page-button-3'));
    expect(getByText('BMW i3')).toBeTruthy();
  });

  it('lets the page chips wrap onto more rows instead of overflowing', () => {
    const { getByTestId } = render(<CarPaginatedList pageSize={1} />);
    expect(getByTestId('page-buttons').props.className).toContain('flex-wrap');
  });

  it('disables Prev on the first page and Next on the last', () => {
    const { getByTestId } = render(<CarPaginatedList pageSize={4} />);
    expect(getByTestId('prev-page').props.accessibilityState.disabled).toBe(true);
    fireEvent.press(getByTestId('next-page'));
    expect(getByTestId('next-page').props.accessibilityState.disabled).toBe(true);
  });

  it('hides the pager when everything fits on one page', () => {
    const { queryByTestId } = render(<CarPaginatedList pageSize={10} />);
    expect(queryByTestId('next-page')).toBeNull();
  });

  it('opens car details', () => {
    const { getByTestId } = render(<CarPaginatedList pageSize={10} />);
    fireEvent.press(getByTestId('car-card-c3'));
    expect(router.push).toHaveBeenCalledWith('/home/car-details?id=c3');
  });
});
