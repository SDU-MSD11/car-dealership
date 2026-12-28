import { fireEvent, render } from '@testing-library/react-native';
import { Toggle } from '@/components/ui/Toggle';

describe('Toggle', () => {
  it('shows On / Off and flips on press', () => {
    const onValueChange = jest.fn();
    const { getByRole, getByText, rerender } = render(<Toggle value={false} onValueChange={onValueChange} label="Offers" />);
    expect(getByText('Off')).toBeTruthy();
    fireEvent.press(getByRole('switch'));
    expect(onValueChange).toHaveBeenCalledWith(true);
    rerender(<Toggle value onValueChange={onValueChange} label="Offers" />);
    expect(getByText('On')).toBeTruthy();
    fireEvent.press(getByRole('switch'));
    expect(onValueChange).toHaveBeenLastCalledWith(false);
    expect(getByRole('switch').props.accessibilityState).toMatchObject({ checked: true });
  });

  it('ignores presses when disabled', () => {
    const onValueChange = jest.fn();
    const { getByRole } = render(<Toggle value onValueChange={onValueChange} label="x" disabled />);
    fireEvent.press(getByRole('switch'));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
