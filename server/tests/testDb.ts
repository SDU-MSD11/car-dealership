import path from 'node:path';
import { loadEnvFile } from '../src/config';

/**
 * Tests always run against their own database (default `rental_test`) on the same server, so dev data
 * is never touched. Override with TEST_DATABASE_URL; its database name must end in `_test`.
 */
export function testDatabaseUrl(): string {
  loadEnvFile(path.resolve(__dirname, '../.env'));
  const explicit = process.env.TEST_DATABASE_URL;
  const url = new URL(explicit ?? process.env.DATABASE_URL ?? 'postgres://rental:rental_dev_password@127.0.0.1:5433/rental');
  if (!explicit) url.pathname = '/rental_test';
  const name = url.pathname.replace(/^\//, '');
  if (!name.endsWith('_test')) throw new Error(`Refusing to run tests against database "${name}" (must end in _test)`);
  return url.toString();
}

export function adminDatabaseUrl(testUrl: string): string {
  const url = new URL(testUrl);
  url.pathname = '/postgres';
  return url.toString();
}
