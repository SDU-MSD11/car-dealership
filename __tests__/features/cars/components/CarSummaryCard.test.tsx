import { render } from '@testing-library/react-native';
import { CarSummaryCard } from '@/features/cars';

const car = { maker: 'Toyota', model: 'Yaris', illustration: 'blue' as const };

describe('CarSummaryCard', () => {
  it('renders the row layout with name, subtitle and car', () => {
    const { getByText, getByTestId, getByLabelText } = render(<CarSummaryCard car={car} subtitle="349 kr per day" />);

    expect(getByText('Toyota Yaris')).toBeTruthy();
    expect(getByText('349 kr per day')).toBeTruthy();
    expect(getByTestId('car-illustration-blue')).toBeTruthy();
    expect(getByLabelText('Toyota Yaris, 349 kr per day')).toBeTruthy();
  });

  it('supports the small size', () => {
    const { getByText } = render(<CarSummaryCard car={car} subtitle="Held for you for 10 min" size="sm" />);
    expect(getByText('Held for you for 10 min')).toBeTruthy();
  });

  it('renders the stacked layout', () => {
    const { getByText, getByTestId } = render(
      <CarSummaryCard car={{ ...car, illustration: 'dark' }} subtitle="349 kr per day" layout="stacked" testID="stacked" />,
    );

    expect(getByTestId('stacked')).toBeTruthy();
    expect(getByTestId('car-illustration-dark')).toBeTruthy();
    expect(getByText('Toyota Yaris')).toBeTruthy();
    expect(getByText('349 kr per day')).toBeTruthy();
  });
});
