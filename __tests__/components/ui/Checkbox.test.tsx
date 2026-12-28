import { fireEvent, render } from '@testing-library/react-native';
import { Checkbox } from '@/components/ui/Checkbox';

describe('Checkbox', () => {
  it('toggles and reports state', () => {
    const onValueChange = jest.fn();
    const { getByRole, getByText, rerender } = render(<Checkbox value={false} onValueChange={onValueChange} label="High contrast" />);
    expect(getByText('High contrast')).toBeTruthy();
    expect(getByRole('checkbox').props.accessibilityState).toMatchObject({ checked: false });
    fireEvent.press(getByRole('checkbox'));
    expect(onValueChange).toHaveBeenCalledWith(true);
    rerender(<Checkbox value onValueChange={onValueChange} label="High contrast" boxFirst />);
    expect(getByRole('checkbox').props.accessibilityState).toMatchObject({ checked: true });
    fireEvent.press(getByRole('checkbox'));
    expect(onValueChange).toHaveBeenLastCalledWith(false);
  });

  it('ignores presses when disabled', () => {
    const onValueChange = jest.fn();
    const { getByRole } = render(<Checkbox value={false} onValueChange={onValueChange} label="x" disabled />);
    fireEvent.press(getByRole('checkbox'));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
