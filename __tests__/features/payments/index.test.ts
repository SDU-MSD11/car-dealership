import { CardForm, PaymentCardManager, toCardInput, usePaymentCardStore } from '@/features/payments';

describe('payments public exports', () => {
  it('exports the manager, form, store and helpers', () => {
    expect(PaymentCardManager).toEqual(expect.any(Function));
    expect(CardForm).toEqual(expect.any(Function));
    expect(usePaymentCardStore).toEqual(expect.any(Function));
    expect(toCardInput).toEqual(expect.any(Function));
  });
});
