import { render } from '@testing-library/react-native';
import { CARS } from '../../../../__mocks__/carFixtures';
import { CarSpecGrid } from '@/features/cars';

describe('CarSpecGrid', () => {
  it('shows seats, gearbox, fuel and bags', () => {
    const { getByText } = render(<CarSpecGrid car={CARS[0]} />);
    expect(getByText('5 seats')).toBeTruthy();
    expect(getByText('Manual')).toBeTruthy();
    expect(getByText('Petrol')).toBeTruthy();
    expect(getByText('2 large bags')).toBeTruthy();
  });

  it('uses singular forms', () => {
    const { getByText } = render(<CarSpecGrid car={{ ...CARS[0], seats: 1, largeBags: 1 }} />);
    expect(getByText('1 seat')).toBeTruthy();
    expect(getByText('1 large bag')).toBeTruthy();
  });
});
