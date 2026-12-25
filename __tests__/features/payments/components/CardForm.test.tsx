import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { CardForm } from '@/features/payments';

const fill = (number: string, expiry: string) => {
  fireEvent.changeText(screen.getByTestId('card-number-input'), number);
  fireEvent.changeText(screen.getByTestId('card-expiry-input'), expiry);
};

describe('CardForm', () => {
  it('shows the demo notice and asks for no security code', () => {
    render(<CardForm onSubmit={jest.fn()} />);
    expect(screen.getByText(/Payments are simulated in this demo/)).toBeTruthy();
    expect(screen.queryByText(/CVC|CVV/i)).toBeNull();
    expect(screen.queryByLabelText(/CVC|CVV/i)).toBeNull();
  });

  it('formats the typed number and expiry', () => {
    render(<CardForm onSubmit={jest.fn()} />);
    fill('4242424242424242', '1229');
    expect(screen.getByTestId('card-number-input').props.value).toBe('4242 4242 4242 4242');
    expect(screen.getByTestId('card-expiry-input').props.value).toBe('12/29');
  });

  it('rejects a bad number and an expired card without submitting', () => {
    const onSubmit = jest.fn();
    render(<CardForm onSubmit={onSubmit} />);
    fill('4242 4242 4242 4241', '01/20');
    fireEvent.press(screen.getByRole('button', { name: 'Save card' }));
    expect(screen.getByText('Check the card number.')).toBeTruthy();
    expect(screen.getByText('This card has expired.')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('only hands brand, last4 and expiry to onSubmit and wipes the number', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    render(<CardForm onSubmit={onSubmit} />);
    fill('4242 4242 4242 4242', '12/99');
    fireEvent.press(screen.getByRole('button', { name: 'Save card' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({ brand: 'Visa', last4: '4242', expMonth: 12, expYear: 2099 });
    expect(JSON.stringify(onSubmit.mock.calls)).not.toContain('4242424242424242');
    await waitFor(() => expect(screen.getByTestId('card-number-input').props.value).toBe(''));
  });

  it('keeps the number and expiry when saving failed so only the fix has to be typed', async () => {
    const onSubmit = jest.fn().mockResolvedValue(false);
    render(<CardForm onSubmit={onSubmit} />);
    fill('4242 4242 4242 4242', '12/99');
    fireEvent.press(screen.getByRole('button', { name: 'Save card' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save card' }).props.accessibilityState?.busy).not.toBe(true));
    expect(screen.getByTestId('card-number-input').props.value).toBe('4242 4242 4242 4242');
    expect(screen.getByTestId('card-expiry-input').props.value).toBe('12/99');
  });

  it('keeps the values when onSubmit throws', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error('boom'));
    render(<CardForm onSubmit={onSubmit} />);
    fill('4242 4242 4242 4242', '12/99');
    fireEvent.press(screen.getByRole('button', { name: 'Save card' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(screen.getByTestId('card-number-input').props.value).toBe('4242 4242 4242 4242');
  });

  it('does not clear the fields before the server answered', async () => {
    let resolve: (v: boolean) => void = () => undefined;
    const onSubmit = jest.fn(() => new Promise<boolean>((r) => (resolve = r)));
    render(<CardForm onSubmit={onSubmit} />);
    fill('4242 4242 4242 4242', '12/99');
    fireEvent.press(screen.getByRole('button', { name: 'Save card' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(screen.getByTestId('card-number-input').props.value).toBe('4242 4242 4242 4242');
    await act(async () => resolve(true));
    await waitFor(() => expect(screen.getByTestId('card-number-input').props.value).toBe(''));
  });

  it('tells autofill and password managers to stay away from the fields', () => {
    render(<CardForm onSubmit={jest.fn()} />);
    for (const id of ['card-number-input', 'card-expiry-input']) {
      expect(screen.getByTestId(id).props).toMatchObject({
        autoComplete: 'off',
        textContentType: 'none',
        importantForAutofill: 'noExcludeDescendants',
        autoCorrect: false,
      });
    }
  });

  it('shows a server error and supports cancel', () => {
    const onCancel = jest.fn();
    render(<CardForm onSubmit={jest.fn()} onCancel={onCancel} error="Nope" />);
    expect(screen.getByText('Nope')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
  });
});
