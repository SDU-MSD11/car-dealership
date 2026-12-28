import { fireEvent, render, screen } from '@testing-library/react-native';
import { DateTimeSheet } from '@/features/booking';

const range = { min: new Date(2026, 11, 17, 9, 15), max: new Date(2027, 0, 5, 12, 0) };
const value = new Date(2026, 11, 18, 10, 0);

const setup = (over: Partial<React.ComponentProps<typeof DateTimeSheet>> = {}) => {
  const onConfirm = jest.fn();
  const onClose = jest.fn();
  render(<DateTimeSheet visible title="Pick-up" value={value} range={range} hint="Hint text" onConfirm={onConfirm} onClose={onClose} {...over} />);
  return { onConfirm, onClose };
};

describe('DateTimeSheet', () => {
  it('shows the month, the chosen moment and the hint', () => {
    setup();
    expect(screen.getByText('December 2026')).toBeTruthy();
    expect(screen.getByTestId('datetime-summary').props.children).toBe('Fri 18 Dec, 10:00');
    expect(screen.getByText('Hint text')).toBeTruthy();
  });

  it('confirms the chosen value', () => {
    const { onConfirm } = setup();
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledWith(value);
  });

  it('picks another day and keeps the time', () => {
    const { onConfirm } = setup();
    fireEvent.press(screen.getByRole('button', { name: '22 December' }));
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 11, 22, 10, 0));
  });

  it('disables days outside the allowed range', () => {
    setup();
    const past = screen.getByRole('button', { name: '16 December' });
    expect(past.props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('button', { name: '17 December' }).props.accessibilityState.disabled).toBe(false);
  });

  it('steps hours and quarter hours', () => {
    const { onConfirm } = setup();
    fireEvent.press(screen.getByRole('button', { name: 'Later hour' }));
    fireEvent.press(screen.getByRole('button', { name: 'Later minutes' }));
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 11, 18, 11, 15));
  });

  it('can not step before the minimum, so the earliest pick-up is not in the past', () => {
    const { onConfirm } = setup({ value: new Date(2026, 11, 17, 9, 15) });
    expect(screen.getByRole('button', { name: 'Earlier minutes' }).props.accessibilityState?.disabled).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Earlier hour' }));
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 11, 17, 9, 15));
  });

  it('clamps a day pick to the minimum time', () => {
    const { onConfirm } = setup({ value: new Date(2026, 11, 18, 7, 0) });
    fireEvent.press(screen.getByRole('button', { name: '17 December' }));
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(onConfirm).toHaveBeenCalledWith(new Date(2026, 11, 17, 9, 15));
  });

  it('navigates months within the range only', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Previous month' }).props.accessibilityState?.disabled).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('January 2027')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next month' }).props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByRole('button', { name: '6 January' }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('button', { name: '5 January' }).props.accessibilityState.disabled).toBe(false);
    fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByText('December 2026')).toBeTruthy();
  });

  it('closes', () => {
    const { onClose } = setup();
    fireEvent.press(screen.getAllByRole('button', { name: 'Close' })[0]);
    expect(onClose).toHaveBeenCalled();
  });
});
