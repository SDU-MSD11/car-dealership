import { fireEvent, render } from '@testing-library/react-native';
import { CARS, makeCar } from '../../../../__mocks__/carFixtures';
import { CarCard } from '@/features/cars';

describe('CarCard', () => {
  it('shows name, specs, walk, price and the action', () => {
    const { getByText } = render(<CarCard car={CARS[0]} onPress={jest.fn()} />);

    expect(getByText('Toyota Yaris')).toBeTruthy();
    expect(getByText('5 seats, petrol')).toBeTruthy();
    expect(getByText('3 min walk')).toBeTruthy();
    expect(getByText('349 kr')).toBeTruthy();
    expect(getByText('per day')).toBeTruthy();
    expect(getByText('View car')).toBeTruthy();
  });

  it('uses km away for distant cars', () => {
    const { getByText } = render(<CarCard car={makeCar({ walkMinutes: 90, distanceMeters: 7200 })} onPress={jest.fn()} />);
    expect(getByText('7.2 km away')).toBeTruthy();
  });

  it('calls onPress with the car', () => {
    const onPress = jest.fn();
    const { getByTestId } = render(<CarCard car={CARS[1]} onPress={onPress} />);

    fireEvent.press(getByTestId('car-card-c2'));

    expect(onPress).toHaveBeenCalledWith(CARS[1]);
  });

  it('has a descriptive accessibility label', () => {
    const { getByLabelText } = render(<CarCard car={CARS[0]} primary={false} onPress={jest.fn()} />);
    expect(getByLabelText('Toyota Yaris, 5 seats, petrol, 3 min walk, 349 kr per day. View car')).toBeTruthy();
  });
});
