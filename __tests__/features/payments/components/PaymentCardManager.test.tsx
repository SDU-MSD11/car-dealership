import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { api } from '@/utils/api';
import type { PaymentCard } from '@/utils/api';
import { PaymentCardManager, usePaymentCardStore } from '@/features/payments';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { listCards: jest.fn(), addCard: jest.fn(), deleteCard: jest.fn(), setDefaultCard: jest.fn() } };
});

const mocked = api as unknown as Record<'listCards' | 'addCard' | 'deleteCard' | 'setDefaultCard', jest.Mock>;
const card = (id: string, last4: string, over: Partial<PaymentCard> = {}): PaymentCard => ({
  id,
  brand: 'Visa',
  last4,
  expMonth: 12,
  expYear: 2099,
  isDefault: false,
  ...over,
});
const cards = [card('1', '4821', { isDefault: true }), card('2', '0002')];

describe('PaymentCardManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePaymentCardStore.getState().clear();
    mocked.listCards.mockResolvedValue(cards);
  });

  it('lists the saved cards and marks the default', async () => {
    render(<PaymentCardManager />);
    expect(screen.getByRole('progressbar')).toBeTruthy();
    expect(await screen.findByText('Visa ending 4821')).toBeTruthy();
    expect(screen.getByText('Visa ending 0002')).toBeTruthy();
    expect(screen.getByText(/Default/)).toBeTruthy();
  });

  it('shows an empty state and an error with retry', async () => {
    mocked.listCards.mockResolvedValueOnce([]);
    const view = render(<PaymentCardManager />);
    expect(await screen.findByText('No saved cards')).toBeTruthy();
    view.unmount();

    usePaymentCardStore.getState().clear();
    mocked.listCards.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(cards);
    render(<PaymentCardManager />);
    fireEvent.press(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Visa ending 4821')).toBeTruthy();
  });

  it('works as a picker', async () => {
    const onSelect = jest.fn();
    render(<PaymentCardManager onSelect={onSelect} selectedId="1" />);
    fireEvent.press(await screen.findByRole('button', { name: 'Pay with Visa ending 0002' }));
    expect(onSelect).toHaveBeenCalledWith(cards[1]);
  });

  it('does not let an expired card be picked', async () => {
    mocked.listCards.mockResolvedValue([card('3', '1111', { expYear: 2020 })]);
    const onSelect = jest.fn();
    render(<PaymentCardManager onSelect={onSelect} />);
    const row = await screen.findByRole('button', { name: 'Pay with Visa ending 1111' });
    expect(row.props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(/Expired/)).toBeTruthy();
  });

  it('makes a card the default', async () => {
    mocked.setDefaultCard.mockResolvedValue(cards[1]);
    render(<PaymentCardManager />);
    fireEvent.press(await screen.findByRole('link', { name: 'Make Visa ending 0002 default' }));
    await waitFor(() => expect(mocked.setDefaultCard).toHaveBeenCalledWith('2'));
  });

  it('asks before deleting and then deletes', async () => {
    mocked.deleteCard.mockResolvedValue(undefined);
    render(<PaymentCardManager />);
    fireEvent.press(await screen.findByRole('link', { name: 'Delete Visa ending 0002' }));
    expect(mocked.deleteCard).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('link', { name: 'Keep' }));
    fireEvent.press(screen.getByRole('link', { name: 'Delete Visa ending 0002' }));
    fireEvent.press(screen.getByRole('link', { name: 'Confirm delete Visa ending 0002' }));
    await waitFor(() => expect(mocked.deleteCard).toHaveBeenCalledWith('2'));
  });

  it('shows an error when an action fails', async () => {
    mocked.deleteCard.mockRejectedValue(new Error('x'));
    render(<PaymentCardManager />);
    fireEvent.press(await screen.findByRole('link', { name: 'Delete Visa ending 0002' }));
    fireEvent.press(screen.getByRole('link', { name: 'Confirm delete Visa ending 0002' }));
    expect(await screen.findByText('Something went wrong. Try again.')).toBeTruthy();
  });

  it('adds a card without ever sending the full number', async () => {
    mocked.addCard.mockResolvedValue(card('9', '4242'));
    const onSelect = jest.fn();
    render(<PaymentCardManager onSelect={onSelect} />);
    fireEvent.press(await screen.findByRole('button', { name: 'Add card' }));
    fireEvent.changeText(screen.getByTestId('card-number-input'), '4242424242424242');
    fireEvent.changeText(screen.getByTestId('card-expiry-input'), '1299');
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save card' }));
    });
    await waitFor(() => expect(mocked.addCard).toHaveBeenCalledTimes(1));
    expect(mocked.addCard).toHaveBeenCalledWith({ brand: 'Visa', last4: '4242', expMonth: 12, expYear: 2099 });
    expect(JSON.stringify(mocked.addCard.mock.calls)).not.toContain('4242424242424242');
    await waitFor(() => expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: '9' })));
  });

  it('shows the server error when saving fails and starts in add mode on request', async () => {
    mocked.listCards.mockResolvedValue([]);
    mocked.addCard.mockRejectedValue(new Error('x'));
    render(<PaymentCardManager startAdding onSelect={jest.fn()} />);
    fireEvent.changeText(await screen.findByTestId('card-number-input'), '4242424242424242');
    fireEvent.changeText(screen.getByTestId('card-expiry-input'), '1299');
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Save card' }));
    });
    expect(await screen.findByText('Something went wrong. Try again.')).toBeTruthy();
    // The typed values survive the error.
    expect(screen.getByTestId('card-number-input').props.value).toBe('4242 4242 4242 4242');
    expect(screen.getByTestId('card-expiry-input').props.value).toBe('12/99');
  });
});
