import { render } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import Screen from '@/app/(main)/(booking)/booking/confirmation';

const mockView = jest.fn((_props?: unknown) => null);
jest.mock('@/features/booking', () => ({
  ConfirmationView: (props: unknown) => mockView(props),
}));

describe('ConfirmationScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('renders the feature view with the route params', () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'b1' });
    render(<Screen />);
    expect(mockView).toHaveBeenCalledWith({ id: 'b1', quoted: undefined });
  });

  it('passes the total the user saw', () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'b1', quoted: '1047' });
    render(<Screen />);
    expect(mockView).toHaveBeenCalledWith({ id: 'b1', quoted: '1047' });
  });
});
