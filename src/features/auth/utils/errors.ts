import { isApiError } from '@/utils/api';
import type { ApiErrorCode } from '@/utils/api';

export interface FormError {
  code: ApiErrorCode | 'UNKNOWN';
  /** Message for the whole form (shown when there are no field errors, or alongside them). */
  message: string;
  /** Server validation messages keyed by field name. */
  fields: Record<string, string>;
}

const MESSAGES: Partial<Record<ApiErrorCode, string>> = {
  NETWORK_ERROR: "We can't reach the server. Check your connection and try again.",
  RATE_LIMITED: 'Too many attempts. Wait a moment and try again.',
  INTERNAL: 'Something went wrong on our side. Try again in a moment.',
  INVALID_CREDENTIALS: 'The email or password is wrong.',
  UNAUTHORIZED: 'Your session has expired. Log in again.',
};

/** Turns any thrown value into text a person can act on, plus server field errors. Never includes request data. */
export function toFormError(e: unknown): FormError {
  if (isApiError(e)) {
    return {
      code: e.code,
      message: MESSAGES[e.code] ?? e.message ?? 'Something went wrong. Try again.',
      fields: e.fields ?? {},
    };
  }
  return { code: 'UNKNOWN', message: 'Something went wrong. Try again.', fields: {} };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isEmail = (value: string): boolean => EMAIL_RE.test(value.trim());
