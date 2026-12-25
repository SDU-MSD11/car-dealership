import { ApiError } from '@/utils/api';
import { isEmail, toFormError } from '@/features/auth/utils/errors';

describe('toFormError', () => {
  it('describes wrong credentials', () => {
    expect(toFormError(new ApiError('INVALID_CREDENTIALS', 'x', 401))).toMatchObject({
      code: 'INVALID_CREDENTIALS',
      message: 'The email or password is wrong.',
    });
  });

  it('describes network, rate limit and server errors in plain words', () => {
    expect(toFormError(new ApiError('NETWORK_ERROR', 'x')).message).toMatch(/can't reach the server/i);
    expect(toFormError(new ApiError('RATE_LIMITED', 'x', 429)).message).toMatch(/too many attempts/i);
    expect(toFormError(new ApiError('INTERNAL', 'x', 500)).message).toMatch(/our side/i);
    expect(toFormError(new ApiError('UNAUTHORIZED', 'x', 401)).message).toMatch(/session has expired/i);
  });

  it('keeps the server message and field errors for validation errors', () => {
    const err = toFormError(new ApiError('VALIDATION_ERROR', 'Check the form', 400, { email: 'Invalid email' }));
    expect(err.message).toBe('Check the form');
    expect(err.fields).toEqual({ email: 'Invalid email' });
  });

  it('copes with unknown thrown values', () => {
    expect(toFormError(new Error('boom'))).toMatchObject({ code: 'UNKNOWN', fields: {} });
    expect(toFormError('boom').message).toMatch(/something went wrong/i);
  });
});

describe('isEmail', () => {
  it('validates the basic shape', () => {
    expect(isEmail('freja@example.com')).toBe(true);
    expect(isEmail(' freja@example.com ')).toBe(true);
    expect(isEmail('freja@')).toBe(false);
    expect(isEmail('freja example.com')).toBe(false);
    expect(isEmail('')).toBe(false);
  });
});
