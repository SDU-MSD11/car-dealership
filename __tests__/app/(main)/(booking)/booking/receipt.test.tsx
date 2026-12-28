import { render } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import Screen from '@/app/(main)/(booking)/booking/receipt';

const mockView = jest.fn((_props?: unknown) => null);
jest.mock('@/features/booking', () => ({
  ReceiptView: (props: unknown) => mockView(props),
}));

describe('ReceiptScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders the feature view with the route params', () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'b1' });
    render(<Screen />);
    expect(mockView).toHaveBeenCalledWith({ id: 'b1' });
  });
});
