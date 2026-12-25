import { fireEvent, render } from '@testing-library/react-native';
import { Chip } from '@/components/ui/Chip';

describe('Chip', () => {
  it('renders, presses and reflects selection', () => {
    const onPress = jest.fn();
    const { getByRole, rerender } = render(<Chip label="Electric" onPress={onPress} />);
    fireEvent.press(getByRole('button'));
    expect(onPress).toHaveBeenCalled();
    expect(getByRole('button').props.className).toContain('bg-card');
    rerender(<Chip label="Electric" selected size="sm" onPress={onPress} />);
    expect(getByRole('button').props.className).toContain('bg-dark');
    expect(getByRole('button').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('has a 44px touch target at both sizes (the small pill is 36px plus 4px of slop above and below)', () => {
    const { getByRole, rerender } = render(<Chip label="Page 1" size="sm" />);
    expect(getByRole('button').props.className).toContain('min-h-[36px]');
    expect(getByRole('button').props.hitSlop).toEqual({ top: 4, bottom: 4 });
    rerender(<Chip label="Electric" />);
    expect(getByRole('button').props.className).toContain('min-h-touch');
    expect(getByRole('button').props.hitSlop).toBeUndefined();
  });
});
