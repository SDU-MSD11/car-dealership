import { fireEvent, render } from '@testing-library/react-native';
import { ErrorState } from '@/components/ui/ErrorState';

describe('ErrorState', () => {
  it('shows defaults and a retry button', () => {
    const onRetry = jest.fn();
    const { getByText } = render(<ErrorState onRetry={onRetry} />);
    expect(getByText('Something went wrong')).toBeTruthy();
    fireEvent.press(getByText('Try again'));
    expect(onRetry).toHaveBeenCalled();
  });

  it('supports custom copy and no retry', () => {
    const { getByText, queryByText } = render(<ErrorState title="Offline" message="No network" />);
    expect(getByText('Offline')).toBeTruthy();
    expect(getByText('No network')).toBeTruthy();
    expect(queryByText('Try again')).toBeNull();
  });
});
