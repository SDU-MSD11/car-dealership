import { fireEvent, render } from '@testing-library/react-native';
import { CarFilterForm, DEFAULT_FILTERS, useCarStore } from '@/features/cars';

describe('CarFilterForm', () => {
  beforeEach(() => {
    useCarStore.setState({ filters: DEFAULT_FILTERS, sort: 'distance' });
  });

  it('changes the sort', () => {
    const { getByTestId } = render(<CarFilterForm />);
    fireEvent.press(getByTestId('sort-price'));
    expect(useCarStore.getState().sort).toBe('price');
  });

  it('toggles fuel types on and off', () => {
    const { getByTestId } = render(<CarFilterForm />);
    fireEvent.press(getByTestId('fuel-electric'));
    fireEvent.press(getByTestId('fuel-hybrid'));
    expect(useCarStore.getState().filters.fuel).toEqual(['electric', 'hybrid']);
    fireEvent.press(getByTestId('fuel-electric'));
    expect(useCarStore.getState().filters.fuel).toEqual(['hybrid']);
  });

  it('sets and clears the gearbox', () => {
    const { getByTestId } = render(<CarFilterForm />);
    fireEvent.press(getByTestId('gearbox-automatic'));
    expect(useCarStore.getState().filters.transmission).toBe('Automatic');
    fireEvent.press(getByTestId('gearbox-any'));
    expect(useCarStore.getState().filters.transmission).toBeNull();
  });

  it('sets the minimum seats', () => {
    const { getByTestId } = render(<CarFilterForm />);
    fireEvent.press(getByTestId('seats-5+'));
    expect(useCarStore.getState().filters.minSeats).toBe(5);
    fireEvent.press(getByTestId('seats-Any'));
    expect(useCarStore.getState().filters.minSeats).toBeNull();
  });

  it('sets the maximum price with the slider', () => {
    const { getByTestId, getByText } = render(<CarFilterForm />);
    expect(getByText('Any price')).toBeTruthy();

    fireEvent.press(getByTestId('segment-400'));
    expect(useCarStore.getState().filters.maxPrice).toBe(400);
    expect(getByText('Up to 400 kr per day')).toBeTruthy();

    fireEvent.press(getByTestId('segment-any'));
    expect(useCarStore.getState().filters.maxPrice).toBeNull();
  });

  it('reflects the selected state of chips', () => {
    useCarStore.setState({ filters: { ...DEFAULT_FILTERS, fuel: ['diesel'] } });
    const { getByTestId } = render(<CarFilterForm />);
    expect(getByTestId('fuel-diesel').props.accessibilityState.selected).toBe(true);
    expect(getByTestId('fuel-petrol').props.accessibilityState.selected).toBe(false);
  });
});
