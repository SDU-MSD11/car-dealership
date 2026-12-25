import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError, notFound } from '../errors';
import { logger } from '../logger';

export const notFoundHandler: RequestHandler = (_req, _res, next) => next(notFound('Route'));

interface HttpishError {
  type?: string;
  status?: number;
  statusCode?: number;
}

/** Error code and a fixed message per 4xx status; err.message is never echoed (it may contain the path). */
function clientError(status: number): { code: string; message: string } {
  switch (status) {
    case 400:
      return { code: 'VALIDATION_ERROR', message: 'Invalid request' };
    case 401:
      return { code: 'UNAUTHORIZED', message: 'Authentication required' };
    case 404:
      return { code: 'NOT_FOUND', message: 'Resource not found' };
    case 429:
      return { code: 'RATE_LIMITED', message: 'Too many requests, try again later' };
    default:
      return { code: 'VALIDATION_ERROR', message: 'Invalid request' };
  }
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof AppError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.fields ? { fields: err.fields } : {}) },
    });
    return;
  }

  // body-parser failures: malformed JSON, too large, unsupported charset/encoding
  const e = err as HttpishError;
  if (typeof e?.type === 'string' && e.type.startsWith('entity.')) {
    const message = e.type === 'entity.too.large' ? 'Request body too large' : 'Malformed request body';
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message } });
    return;
  }
  if (e?.type === 'charset.unsupported' || e?.type === 'encoding.unsupported') {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Unsupported encoding' } });
    return;
  }

  // Anything else that carries a 4xx status (e.g. an undecodable path, 405/415 from middleware) is the client's fault.
  const status = e?.status ?? e?.statusCode;
  if (typeof status === 'number' && Number.isInteger(status) && status >= 400 && status < 500) {
    res.status(status).json({ error: clientError(status) });
    return;
  }

  logger.error('Unhandled error', err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
};
