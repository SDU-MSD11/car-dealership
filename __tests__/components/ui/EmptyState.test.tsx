import { fireEvent, render } from '@testing-library/react-native';
import { EmptyState } from '@/components/ui/EmptyState';

describe('EmptyState', () => {
  it('shows title, message and an action', () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <EmptyState title="No cars found" message="Try other filters" icon="filters" action={{ label: 'Clear filters', onPress }} />,
    );
    expect(getByText('No cars found')).toBeTruthy();
    expect(getByText('Try other filters')).toBeTruthy();
    fireEvent.press(getByText('Clear filters'));
    expect(onPress).toHaveBeenCalled();
  });

  it('renders with just a title', () => {
    const { getByText, queryByRole } = render(<EmptyState title="Nothing here" />);
    expect(getByText('Nothing here')).toBeTruthy();
    expect(queryByRole('button')).toBeNull();
  });
});
