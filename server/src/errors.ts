export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'INVALID_CREDENTIALS'
  | 'CARD_DECLINED'
  | 'NOT_FOUND'
  | 'EMAIL_TAKEN'
  | 'CAR_UNAVAILABLE'
  | 'ACTIVE_BOOKING_EXISTS'
  | 'NOT_ENOUGH_POINTS'
  | 'RATE_LIMITED'
  | 'INTERNAL';

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  INVALID_CREDENTIALS: 401,
  CARD_DECLINED: 402,
  NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  CAR_UNAVAILABLE: 409,
  ACTIVE_BOOKING_EXISTS: 409,
  NOT_ENOUGH_POINTS: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
    this.status = STATUS[code];
  }
}

export const notFound = (what = 'Resource') => new AppError('NOT_FOUND', `${what} not found`);
