import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Pool } from 'pg';
import type { Config } from './config';
import type { AppContext } from './context';
import { errorHandler, notFoundHandler } from './http/errorHandler';
import { createLimiters } from './http/rateLimit';
import { logPath } from './http/accessLog';
import { logger } from './logger';
import { authRouter } from './routes/auth';
import { bookingsRouter } from './routes/bookings';
import { carsRouter, zonesRouter } from './routes/cars';
import { meRouter } from './routes/me';
import { rewardsRouter } from './routes/rewards';
import { supportRouter } from './routes/support';

export interface AppDeps {
  pool: Pool;
  config: Config;
  now?: () => Date;
}

/** Builds the Express app without listening, so tests can drive it with supertest. */
export function createApp(deps: AppDeps): Express {
  const ctx: AppContext = { pool: deps.pool, config: deps.config, now: deps.now ?? (() => new Date()) };
  const { config } = ctx;
  const limiters = createLimiters(config);

  const app = express();
  app.disable('x-powered-by');
  app.set('etag', false);
  if (config.trustProxy > 0) app.set('trust proxy', config.trustProxy);

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin) ? true : false),
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );

  if (config.nodeEnv !== 'test') {
    app.use((req, res, next) => {
      const start = Date.now();
      // Full original path (not the router-relative one); query strings and bodies are never logged.
      res.on('finish', () => logger.info(`${req.method} ${logPath(req.originalUrl)} ${res.statusCode} ${Date.now() - start}ms`));
      next();
    });
  }

  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: config.bodyLimit, strict: true }));

  const api = express.Router();
  api.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  api.use('/auth', authRouter(ctx, limiters));
  api.use('/me', meRouter(ctx, limiters));
  api.use('/cars', carsRouter(ctx));
  api.use('/zones', zonesRouter(ctx));
  api.use('/bookings', bookingsRouter(ctx));
  api.use('/rewards', rewardsRouter(ctx));
  api.use('/support', supportRouter(ctx, limiters.support));
  app.use('/api', api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
