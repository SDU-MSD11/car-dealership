import { api } from '@/utils/api';
import type { PaymentCard } from '@/utils/api';
import { usePaymentCardStore } from '@/features/payments';
import { useAuthStore } from '@/store/useAuthStore';

jest.mock('@/utils/api', () => {
  const actual = jest.requireActual('@/utils/api');
  return { ...actual, api: { listCards: jest.fn(), addCard: jest.fn(), deleteCard: jest.fn(), setDefaultCard: jest.fn() } };
});

const mocked = api as unknown as Record<'listCards' | 'addCard' | 'deleteCard' | 'setDefaultCard', jest.Mock>;
const card = (id: string, isDefault = false): PaymentCard => ({ id, brand: 'Visa', last4: '4821', expMonth: 12, expYear: 2031, isDefault });

describe('usePaymentCardStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    usePaymentCardStore.getState().clear();
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
  });

  it('loads cards', async () => {
    mocked.listCards.mockResolvedValue([card('1', true)]);
    await usePaymentCardStore.getState().load();
    expect(usePaymentCardStore.getState()).toMatchObject({ status: 'ready', cards: [card('1', true)] });
  });

  it('records a load error and rethrows', async () => {
    mocked.listCards.mockRejectedValue(new Error('offline'));
    await expect(usePaymentCardStore.getState().load()).rejects.toThrow('offline');
    expect(usePaymentCardStore.getState()).toMatchObject({ status: 'error', error: 'offline' });
    mocked.listCards.mockRejectedValue('weird');
    await expect(usePaymentCardStore.getState().load()).rejects.toBe('weird');
    expect(usePaymentCardStore.getState().error).toBe('Something went wrong');
  });

  it('sends only brand, last4 and expiry when adding, even if more is passed', async () => {
    mocked.addCard.mockResolvedValue(card('2', true));
    mocked.listCards.mockResolvedValue([card('2', true)]);
    const sneaky = { brand: 'Visa', last4: '4242', expMonth: 12, expYear: 2029, number: '4242424242424242' } as never;
    await usePaymentCardStore.getState().add(sneaky);
    expect(mocked.addCard).toHaveBeenCalledWith({ brand: 'Visa', last4: '4242', expMonth: 12, expYear: 2029 });
    expect(JSON.stringify(mocked.addCard.mock.calls)).not.toContain('4242424242424242');
    expect(usePaymentCardStore.getState().cards).toHaveLength(1);
  });

  it('removes and sets the default, then reloads', async () => {
    mocked.listCards.mockResolvedValue([card('1')]);
    await usePaymentCardStore.getState().remove('9');
    expect(mocked.deleteCard).toHaveBeenCalledWith('9');
    await usePaymentCardStore.getState().makeDefault('1');
    expect(mocked.setDefaultCard).toHaveBeenCalledWith('1');
    expect(mocked.listCards).toHaveBeenCalledTimes(2);
  });

  it('does not fail an action when the follow-up reload fails', async () => {
    mocked.deleteCard.mockResolvedValue(undefined);
    mocked.listCards.mockRejectedValue(new Error('offline'));
    await expect(usePaymentCardStore.getState().remove('1')).resolves.toBeUndefined();
  });

  it('clears on logout', () => {
    useAuthStore.setState({ status: 'signedIn', token: 't', user: null });
    usePaymentCardStore.setState({ cards: [card('1')], status: 'ready' });
    useAuthStore.setState({ status: 'signedOut', token: null });
    expect(usePaymentCardStore.getState()).toMatchObject({ cards: [], status: 'idle' });
  });

  it('drops a card list that arrives after logout or for another account', async () => {
    useAuthStore.setState({ status: 'signedIn', token: 't', user: { id: 'u1' } as never });
    let resolve: (c: PaymentCard[]) => void = () => undefined;
    mocked.listCards.mockReturnValue(new Promise<PaymentCard[]>((r) => (resolve = r)));
    const pending = usePaymentCardStore.getState().load();
    useAuthStore.setState({ status: 'signedOut', token: null, user: null });
    resolve([card('1', true)]);
    await pending;
    expect(usePaymentCardStore.getState()).toMatchObject({ cards: [], status: 'idle' });
  });

  it('forgets the cards when another account signs in directly', () => {
    useAuthStore.setState({ status: 'signedIn', token: 't', user: { id: 'u1' } as never });
    usePaymentCardStore.setState({ cards: [card('1')], status: 'ready' });
    useAuthStore.setState({ user: { id: 'u2' } as never });
    expect(usePaymentCardStore.getState()).toMatchObject({ cards: [], status: 'idle' });
  });
});
