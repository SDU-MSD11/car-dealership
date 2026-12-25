import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AppContext } from '../context';
import { AppError } from '../errors';
import { sha256 } from '../lib/crypto';

declare module 'express-serve-static-core' {
  interface Request {
    userId?: string;
    tokenHash?: string;
  }
}

function bearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const match = /^Bearer ([A-Za-z0-9_-]{20,128})$/.exec(header);
  return match ? (match[1] ?? null) : null;
}

/** Resolves the session from the Authorization header. `optional` lets anonymous requests through. */
export function authenticate(ctx: AppContext, optional = false): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const token = bearer(req);
    if (!token) {
      if (optional) return next();
      return next(new AppError('UNAUTHORIZED', 'Authentication required'));
    }
    const tokenHash = sha256(token);
    const { rows } = await ctx.pool.query<{ user_id: string }>(
      'SELECT user_id FROM sessions WHERE token_hash = $1 AND expires_at > $2',
      [tokenHash, ctx.now()],
    );
    const row = rows[0];
    if (!row) {
      if (optional) return next();
      return next(new AppError('UNAUTHORIZED', 'Invalid or expired session'));
    }
    req.userId = row.user_id;
    req.tokenHash = tokenHash;
    next();
  };
}

/** For handlers behind `authenticate` (non optional). */
export function requireUserId(req: Request): string {
  if (!req.userId) throw new AppError('UNAUTHORIZED', 'Authentication required');
  return req.userId;
}
