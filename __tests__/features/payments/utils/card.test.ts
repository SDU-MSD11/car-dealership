import {
  detectBrand,
  digitsOnly,
  formatCardNumber,
  formatExpiry,
  isCardExpired,
  parseExpiry,
  passesLuhn,
  toCardInput,
  validateCardForm,
} from '@/features/payments';

describe('card utils', () => {
  it('strips and groups digits', () => {
    expect(digitsOnly('4242-4242 abc')).toBe('42424242');
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('42424')).toBe('4242 4');
    expect(formatCardNumber('1'.repeat(30)).replace(/ /g, '')).toHaveLength(19);
  });

  it('formats the expiry as MM/YY', () => {
    expect(formatExpiry('1')).toBe('1');
    expect(formatExpiry('122')).toBe('12/2');
    expect(formatExpiry('12/29')).toBe('12/29');
    expect(formatExpiry('123456')).toBe('12/34');
  });

  it('detects the brand', () => {
    expect(detectBrand('4242424242424242')).toBe('Visa');
    expect(detectBrand('5555555555554444')).toBe('Mastercard');
    expect(detectBrand('2221000000000009')).toBe('Mastercard');
    expect(detectBrand('2720990000000007')).toBe('Mastercard');
    expect(detectBrand('2721000000000000')).toBe('Card');
    expect(detectBrand('378282246310005')).toBe('Card');
  });

  it('checks the Luhn sum', () => {
    expect(passesLuhn('4242424242424242')).toBe(true);
    expect(passesLuhn('4242424242424241')).toBe(false);
    expect(passesLuhn('42a')).toBe(false);
  });

  it('parses the expiry', () => {
    expect(parseExpiry('12/29')).toEqual({ month: 12, year: 2029 });
    expect(parseExpiry('13/29')).toBeNull();
    expect(parseExpiry('00/29')).toBeNull();
    expect(parseExpiry('1229')).toBeNull();
  });

  it('treats a card as valid through the end of its expiry month', () => {
    const now = new Date(2026, 11, 18);
    expect(isCardExpired({ expMonth: 12, expYear: 2026 }, now)).toBe(false);
    expect(isCardExpired({ expMonth: 11, expYear: 2026 }, now)).toBe(true);
    expect(isCardExpired({ expMonth: 1, expYear: 2025 }, now)).toBe(true);
    expect(isCardExpired({ expMonth: 1, expYear: 2027 }, now)).toBe(false);
  });

  it('validates the form', () => {
    const now = new Date(2026, 11, 18);
    expect(validateCardForm('4242 4242 4242 4242', '12/29', now)).toEqual({});
    expect(validateCardForm('4242 4242 4242 4241', '12/29', now).number).toBeDefined();
    expect(validateCardForm('4242', '12/29', now).number).toBeDefined();
    expect(validateCardForm('4242 4242 4242 4242', '1/29', now).expiry).toMatch(/MM\/YY/);
    expect(validateCardForm('4242 4242 4242 4242', '11/26', now).expiry).toMatch(/expired/);
  });

  it('only exposes brand, last4 and expiry', () => {
    const input = toCardInput('4242 4242 4242 4242', '12/29');
    expect(input).toEqual({ brand: 'Visa', last4: '4242', expMonth: 12, expYear: 2029 });
    expect(JSON.stringify(input)).not.toContain('4242424242424242');
    expect(() => toCardInput('4242 4242 4242 4242', 'nope')).toThrow();
  });
});
