import { render } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import Screen from '@/app/(main)/(home)/home/booking-details';

const mockView = jest.fn((_props?: unknown) => null);
jest.mock('@/features/booking', () => ({
  BookingDetailsView: (props: unknown) => mockView(props),
}));

describe('BookingDetailsScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders the feature view with the route params', () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ carId: 'c1', sheet: 'card' });
    render(<Screen />);
    expect(mockView).toHaveBeenCalledWith({ carId: 'c1', sheet: 'card' });
  });
});
