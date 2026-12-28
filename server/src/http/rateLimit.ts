import type { Request, RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { Config } from '../config';
import { AppError } from '../errors';

/**
 * All counters live in memory, inside this process: they reset on restart and are NOT shared between
 * instances (N instances allow N times the limit). Put a shared store or the proxy/gateway in front
 * before scaling out. The client IP comes from `req.ip`, which depends on TRUST_PROXY (see .env.example).
 */

/** IPv6 addresses are grouped to a /56 so one host cannot dodge the limit by rotating addresses. */
const clientIp = (req: Request): string => ipKeyGenerator(req.ip ?? 'unknown');

/** Lower-cased, trimmed email from the JSON body, or '' when the body has none. Bounded in size. */
function bodyEmail(req: Request): string {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' ? email.trim().toLowerCase().slice(0, 254) : '';
}

interface Options {
  max: number;
  key: (req: Request) => string;
  /** Only failed (status >= 400) requests count. */
  failedOnly?: boolean;
}

/** Every call creates an independent limiter with its own counters. */
function limiter(config: Config, { max, key, failedOnly = false }: Options): RequestHandler {
  if (!config.rateLimit.enabled) return (_req, _res, next) => next();
  return rateLimit({
    windowMs: config.rateLimit.windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: failedOnly,
    keyGenerator: key,
    handler: (_req, _res, next) => next(new AppError('RATE_LIMITED', 'Too many requests, try again later')),
  });
}

/** Runs handlers in order; stops at the first one that responds or errors. */
const chain =
  (first: RequestHandler, second: RequestHandler): RequestHandler =>
  (req, res, next) =>
    first(req, res, (err?: unknown) => (err ? next(err) : second(req, res, next)));

const userKey = (req: Request): string => `user:${req.userId ?? clientIp(req)}`;

/** One limiter per route (or route pair) so a burst on one never blocks another. */
export function createLimiters(config: Config) {
  const rl = config.rateLimit;
  return {
    register: limiter(config, { max: rl.authMax, key: clientIp }),
    // Loose per-IP cap first, then a tighter cap per IP + email that counts failures only.
    login: chain(
      limiter(config, { max: rl.authMax, key: clientIp }),
      limiter(config, { max: rl.loginMax, key: (req) => `${clientIp(req)}|${bodyEmail(req)}`, failedOnly: true }),
    ),
    forgot: limiter(config, { max: rl.forgotMax, key: clientIp }),
    reset: limiter(config, { max: rl.resetMax, key: clientIp }),
    // Both check the account password, so they are throttled per signed-in user (after authentication).
    deleteAccount: limiter(config, { max: rl.accountMax, key: userKey }),
    changeEmail: limiter(config, { max: rl.accountMax, key: userKey }),
    support: limiter(config, { max: rl.supportMax, key: clientIp }),
  };
}

export type Limiters = ReturnType<typeof createLimiters>;
