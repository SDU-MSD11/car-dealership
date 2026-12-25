import { fireEvent, render, screen } from '@testing-library/react-native';
import { PriceBox } from '@/features/booking';

const quote = { days: 3, pricePerDay: 349, subtotal: 1047, reward: null, total: 1047 };

describe('PriceBox', () => {
  it('shows the breakdown without a reward row', () => {
    render(<PriceBox quote={quote} />);
    expect(screen.getByText('3 days at 349 kr')).toBeTruthy();
    expect(screen.getByText('Insurance')).toBeTruthy();
    expect(screen.getByText('Included')).toBeTruthy();
    expect(screen.getByTestId('quote-total').props.children).toBe('1,047 kr');
    expect(screen.queryByTestId('reward-row')).toBeNull();
  });

  it('shows the reward row only when a reward applies', () => {
    render(<PriceBox quote={{ ...quote, reward: { id: 'r', kind: 'discount50', title: '50 kr off', discount: 50 }, total: 997 }} />);
    expect(screen.getByTestId('reward-row')).toBeTruthy();
    expect(screen.getByText('50 kr off')).toBeTruthy();
    expect(screen.getByText('-50 kr')).toBeTruthy();
    expect(screen.getByTestId('quote-total').props.children).toBe('997 kr');
  });

  it('shows loading and error states', () => {
    const onRetry = jest.fn();
    const view = render(<PriceBox quote={null} loading />);
    expect(screen.getByText('Calculating the price...')).toBeTruthy();
    view.rerender(<PriceBox quote={null} error="Could not calculate" onRetry={onRetry} />);
    fireEvent.press(screen.getByRole('link', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
    view.rerender(<PriceBox quote={null} />);
    expect(screen.getByText('Price not available yet.')).toBeTruthy();
  });
});
