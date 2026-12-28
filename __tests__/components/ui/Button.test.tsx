import { fireEvent, render } from '@testing-library/react-native';
import { Button } from '@/components/ui/Button';

describe('Button', () => {
  it('renders a primary button and handles presses', () => {
    const onPress = jest.fn();
    const { getByRole, getByText } = render(<Button title="Choose this car" onPress={onPress} />);
    expect(getByText('Choose this car')).toBeTruthy();
    expect(getByRole('button').props.className).toContain('bg-dark');
    fireEvent.press(getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders the outline variant with icons', () => {
    const { getByRole, getByTestId } = render(
      <Button title="Back" variant="outline" iconLeft="chevron-left" iconRight="chevron-right" testID="b" />,
    );
    expect(getByRole('button').props.className).toContain('border-outline');
    expect(getByTestId('b')).toBeTruthy();
  });

  it('lets a long title wrap (extra large text) instead of cutting it with an ellipsis', () => {
    const { getByText } = render(<Button title="Choose another car from the list" />);
    expect(getByText('Choose another car from the list').props.numberOfLines).toBeUndefined();
    expect(getByText('Choose another car from the list').props.className).toContain('shrink');
  });

  it('does not fire when disabled or loading and exposes state', () => {
    const onPress = jest.fn();
    const { getByRole, rerender, queryByText } = render(<Button title="Go" onPress={onPress} disabled />);
    fireEvent.press(getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
    expect(getByRole('button').props.accessibilityState).toMatchObject({ disabled: true });

    rerender(<Button title="Go" onPress={onPress} loading />);
    fireEvent.press(getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
    expect(getByRole('button').props.accessibilityState).toMatchObject({ busy: true });
    expect(queryByText('Go')).toBeNull();
  });
});
