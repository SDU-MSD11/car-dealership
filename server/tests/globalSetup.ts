import { Client } from 'pg';
import { createPool } from '../src/db/pool';
import { runMigrations } from '../src/db/migrate';
import { adminDatabaseUrl, testDatabaseUrl } from './testDb';

/** Creates the separate test database if needed and brings its schema up to date. */
export default async function globalSetup(): Promise<void> {
  const url = testDatabaseUrl();
  const dbName = new URL(url).pathname.slice(1);

  const admin = new Client({ connectionString: adminDatabaseUrl(url) });
  await admin.connect();
  try {
    const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (exists.rowCount === 0) await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '')}"`);
  } finally {
    await admin.end();
  }

  const pool = createPool(url, 2);
  try {
    await runMigrations(pool);
  } finally {
    await pool.end();
  }
}
