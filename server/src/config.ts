import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');

/** Number of reverse proxies in front of the app. 'true' and 'false' are accepted as 1 and 0. */
const hops = z
  .union([z.enum(['true', 'false']).transform((v) => (v === 'true' ? 1 : 0)), z.coerce.number().int().min(0).max(10)])
  .default(0);

/** Development database (docker-compose.yml). Used implicitly only when NODE_ENV is development or test. */
export const DEV_DATABASE_URL = 'postgres://rental:rental_dev_password@127.0.0.1:5433/rental';

/** The only secret that may be used implicitly, and only when NODE_ENV is development or test. */
export const DEV_APP_SECRET = 'dev-only-secret-change-me-0123456789abcdef';

/** Browser origin of the Expo web dev server. Used implicitly only when NODE_ENV is development or test. */
export const DEV_CORS_ORIGINS = 'http://localhost:8081';

const schema = z.object({
  // No default: an unset or misspelt NODE_ENV must never silently turn on development behaviour.
  NODE_ENV: z.enum(['development', 'test', 'production'], {
    error: () => 'must be set to exactly "development", "test" or "production"',
  }),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1).optional(),
  // No schema default: production must name its origins (see loadConfig).
  CORS_ORIGINS: z.string().optional(),
  APP_SECRET: z.string().min(16).optional(),
  BODY_LIMIT: z.string().default('16kb'),
  RATE_LIMIT_ENABLED: bool.default(true),
  RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().min(1).default(15),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(1).default(30),
  RATE_LIMIT_LOGIN_MAX: z.coerce.number().int().min(1).default(10),
  RATE_LIMIT_FORGOT_MAX: z.coerce.number().int().min(1).default(10),
  RATE_LIMIT_RESET_MAX: z.coerce.number().int().min(1).default(10),
  RATE_LIMIT_ACCOUNT_MAX: z.coerce.number().int().min(1).default(10),
  RATE_LIMIT_SUPPORT_MAX: z.coerce.number().int().min(1).default(10),
  TRUST_PROXY: hops,
  SEED_DEMO_PASSWORD: z.string().min(8).optional(),
});

export interface Config {
  nodeEnv: 'development' | 'test' | 'production';
  host: string;
  port: number;
  databaseUrl: string;
  corsOrigins: string[];
  appSecret: string;
  bodyLimit: string;
  rateLimit: {
    enabled: boolean;
    windowMs: number;
    /** Loose per-IP cap shared by register and login (login also has a tighter IP+email cap). */
    authMax: number;
    loginMax: number;
    forgotMax: number;
    resetMax: number;
    /** Per signed-in user, for routes that check a password (DELETE /me, PATCH /me with a new email). */
    accountMax: number;
    supportMax: number;
  };
  /** Reverse proxy hops to trust for the client IP (0 = none). */
  trustProxy: number;
  seedDemoPassword: string | undefined;
}

/** Loads server/.env (if present) into process.env without overriding real env vars. */
export function loadEnvFile(file = path.resolve(__dirname, '../.env')): void {
  if (fs.existsSync(file)) process.loadEnvFile(file);
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    const hint = issues.includes('NODE_ENV') ? ' (copy server/.env.example to server/.env for local development)' : '';
    throw new Error(`Invalid environment configuration: ${issues}${hint}`);
  }
  const e = parsed.data;
  const devLike = e.NODE_ENV === 'development' || e.NODE_ENV === 'test';
  let appSecret = e.APP_SECRET;
  if (!devLike && (!appSecret || appSecret.length < 32 || appSecret === DEV_APP_SECRET)) {
    throw new Error('APP_SECRET (>= 32 chars, not the development default) is required when NODE_ENV=production');
  }
  if (!devLike && !e.DATABASE_URL) {
    throw new Error('DATABASE_URL is required when NODE_ENV=production (there is no implicit development database)');
  }
  if (!devLike && e.CORS_ORIGINS === undefined) {
    throw new Error('CORS_ORIGINS is required when NODE_ENV=production (comma separated browser origins; empty for none), there is no localhost fallback');
  }
  appSecret ??= DEV_APP_SECRET;
  return {
    nodeEnv: e.NODE_ENV,
    host: e.HOST,
    port: e.PORT,
    databaseUrl: e.DATABASE_URL ?? DEV_DATABASE_URL,
    corsOrigins: (e.CORS_ORIGINS ?? DEV_CORS_ORIGINS).split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    appSecret,
    bodyLimit: e.BODY_LIMIT,
    rateLimit: {
      enabled: e.RATE_LIMIT_ENABLED,
      windowMs: e.RATE_LIMIT_WINDOW_MINUTES * 60_000,
      authMax: e.RATE_LIMIT_AUTH_MAX,
      loginMax: e.RATE_LIMIT_LOGIN_MAX,
      forgotMax: e.RATE_LIMIT_FORGOT_MAX,
      resetMax: e.RATE_LIMIT_RESET_MAX,
      accountMax: e.RATE_LIMIT_ACCOUNT_MAX,
      supportMax: e.RATE_LIMIT_SUPPORT_MAX,
    },
    trustProxy: e.TRUST_PROXY,
    seedDemoPassword: e.SEED_DEMO_PASSWORD,
  };
}
