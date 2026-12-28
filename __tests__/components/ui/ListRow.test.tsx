import { fireEvent, render } from '@testing-library/react-native';
import { ListRow } from '@/components/ui/ListRow';

describe('ListRow', () => {
  it('is a pressable row with a chevron when onPress is given', () => {
    const onPress = jest.fn();
    const { getByRole, getByText } = render(<ListRow title="Rewards" icon="gift" onPress={onPress} />);
    expect(getByText('Rewards')).toBeTruthy();
    fireEvent.press(getByRole('button'));
    expect(onPress).toHaveBeenCalled();
  });

  it('shows label, action link and its own handler', () => {
    const onActionPress = jest.fn();
    const { getByRole, getByText } = render(
      <ListRow label="Pick-up" title="Fri 18 Dec, 10:00" icon="calendar" actionLabel="Change" onActionPress={onActionPress} />,
    );
    expect(getByText('Pick-up')).toBeTruthy();
    fireEvent.press(getByRole('link'));
    expect(onActionPress).toHaveBeenCalled();
  });

  it('falls back to onPress for the action and renders static rows', () => {
    const onPress = jest.fn();
    const { getByRole, rerender, queryByRole } = render(<ListRow title="X" actionLabel="Change" onPress={onPress} />);
    fireEvent.press(getByRole('link'));
    expect(onPress).toHaveBeenCalled();
    rerender(<ListRow title="X" divider={false} />);
    expect(queryByRole('button')).toBeNull();
  });
});
