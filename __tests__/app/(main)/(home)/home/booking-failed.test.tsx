import { render } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import Screen from '@/app/(main)/(home)/home/booking-failed';

const mockView = jest.fn((_props?: unknown) => null);
jest.mock('@/features/booking', () => ({
  BookingFailedView: (props: unknown) => mockView(props),
}));

describe('BookingFailedScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders the feature view with the route params', () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ carId: 'c1' });
    render(<Screen />);
    expect(mockView).toHaveBeenCalledWith({ carId: 'c1' });
  });
});
