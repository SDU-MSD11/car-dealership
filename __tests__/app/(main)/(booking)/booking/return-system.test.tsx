import { render } from '@testing-library/react-native';
import ReturnSystemScreen from '@/app/(main)/(booking)/booking/return-system';

const mockView = jest.fn(() => null);
jest.mock('@/features/booking', () => ({
  ReturnSystemView: () => mockView(),
}));

describe('ReturnSystemScreen', () => {
  it('renders the return view', () => {
    render(<ReturnSystemScreen />);
    expect(mockView).toHaveBeenCalled();
  });
});
