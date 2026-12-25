import { render } from '@testing-library/react-native';
import CurrentBookingScreen from '@/app/(main)/(booking)/current-booking';

const mockView = jest.fn(() => null);
jest.mock('@/features/booking', () => ({
  CurrentBookingView: () => mockView(),
}));

describe('CurrentBookingScreen', () => {
  it('renders the current booking view', () => {
    render(<CurrentBookingScreen />);
    expect(mockView).toHaveBeenCalled();
  });
});
