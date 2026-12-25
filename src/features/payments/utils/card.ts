import type { AddCardInput, CardBrand, PaymentCard } from '@/utils/api';

/** Only digits, no spaces or dashes. */
export const digitsOnly = (value: string): string => value.replace(/\D/g, '');

/** "4242424242424242" -> "4242 4242 4242 4242" (max 19 digits). */
export const formatCardNumber = (value: string): string =>
  digitsOnly(value)
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ');

/** "1229" -> "12/29". Accepts "12/29" too. */
export const formatExpiry = (value: string): string => {
  const d = digitsOnly(value).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export const detectBrand = (digits: string): CardBrand => {
  if (/^4/.test(digits)) return 'Visa';
  if (/^5[1-5]/.test(digits)) return 'Mastercard';
  const two = Number(digits.slice(0, 4));
  if (digits.length >= 4 && two >= 2221 && two <= 2720) return 'Mastercard';
  return 'Card';
};

/** Luhn checksum. */
export const passesLuhn = (digits: string): boolean => {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
};

/** "12/29" -> { month: 12, year: 2029 }, null when malformed. */
export const parseExpiry = (value: string): { month: number; year: number } | null => {
  const m = /^(\d{2})\/(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const month = Number(m[1]);
  if (month < 1 || month > 12) return null;
  return { month, year: 2000 + Number(m[2]) };
};

/** A card is valid through the last day of its expiry month. */
export const isExpired = (expMonth: number, expYear: number, now: Date = new Date()): boolean =>
  expYear < now.getFullYear() || (expYear === now.getFullYear() && expMonth < now.getMonth() + 1);

export const isCardExpired = (card: Pick<PaymentCard, 'expMonth' | 'expYear'>, now?: Date): boolean =>
  isExpired(card.expMonth, card.expYear, now);

export interface CardFormErrors {
  number?: string;
  expiry?: string;
}

export const validateCardForm = (number: string, expiry: string, now: Date = new Date()): CardFormErrors => {
  const errors: CardFormErrors = {};
  const digits = digitsOnly(number);
  if (digits.length < 12 || digits.length > 19 || !passesLuhn(digits)) {
    errors.number = 'Check the card number.';
  }
  const parsed = parseExpiry(expiry);
  if (!parsed) errors.expiry = 'Use the format MM/YY.';
  else if (isExpired(parsed.month, parsed.year, now)) errors.expiry = 'This card has expired.';
  return errors;
};

/** The ONLY data allowed to leave the card form: brand, last four digits and expiry. */
export const toCardInput = (number: string, expiry: string): AddCardInput => {
  const digits = digitsOnly(number);
  const parsed = parseExpiry(expiry);
  if (!parsed) throw new Error('Invalid expiry');
  return { brand: detectBrand(digits), last4: digits.slice(-4), expMonth: parsed.month, expYear: parsed.year };
};
