import { fireEvent, render } from '@testing-library/react-native';
import { Text } from 'react-native';
import { ConfirmSheet } from '@/features/profile';

const setup = (props: Partial<React.ComponentProps<typeof ConfirmSheet>> = {}) => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  const utils = render(
    <ConfirmSheet visible title="Sure?" message="Really?" confirmLabel="Do it" onConfirm={onConfirm} onCancel={onCancel} {...props}>
      <Text>extra</Text>
    </ConfirmSheet>,
  );
  return { ...utils, onConfirm, onCancel };
};

describe('ConfirmSheet', () => {
  it('shows the title, message and children and confirms or cancels', () => {
    const { getByText, getByRole, onConfirm, onCancel } = setup();
    expect(getByText('Sure?')).toBeTruthy();
    expect(getByText('Really?')).toBeTruthy();
    expect(getByText('extra')).toBeTruthy();
    fireEvent.press(getByRole('button', { name: 'Do it' }));
    expect(onConfirm).toHaveBeenCalled();
    fireEvent.press(getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('shows an error', () => {
    expect(setup({ error: 'Nope' }).getByText('Nope')).toBeTruthy();
  });

  it('does not close while loading', () => {
    const { getAllByLabelText, onCancel } = setup({ loading: true });
    fireEvent.press(getAllByLabelText('Close')[0]);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('can disable the confirm button', () => {
    const { getByRole, onConfirm } = setup({ confirmDisabled: true });
    fireEvent.press(getByRole('button', { name: 'Do it' }));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('renders nothing when hidden', () => {
    expect(setup({ visible: false }).queryByText('Sure?')).toBeNull();
  });
});
