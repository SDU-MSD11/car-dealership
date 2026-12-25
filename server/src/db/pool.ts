import { Pool, type PoolClient, type QueryResultRow } from 'pg';

export type Db = Pick<Pool, 'query'> | Pick<PoolClient, 'query'>;

export interface PoolTimeouts {
  /** Waiting for a free connection (or a new one) before failing the request. */
  connectionTimeoutMillis?: number;
  /** Server-side cap for any single statement. */
  statementTimeoutMillis?: number;
  /** Server-side cap for a transaction that sits idle, so a stuck request cannot hold row locks forever. */
  idleInTransactionMillis?: number;
}

export function createPool(databaseUrl: string, max = 10, timeouts: PoolTimeouts = {}): Pool {
  const pool = new Pool({
    connectionString: databaseUrl,
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: timeouts.connectionTimeoutMillis ?? 5_000,
    statement_timeout: timeouts.statementTimeoutMillis ?? 15_000,
    idle_in_transaction_session_timeout: timeouts.idleInTransactionMillis ?? 15_000,
  });
  // An error on an idle client must not crash the process.
  pool.on('error', () => undefined);
  // Neither must one on a checked-out client: the server ends a transaction that sits idle for too long
  // (idle_in_transaction_session_timeout) without any query being active, and pg then emits 'error'.
  pool.on('connect', (client) => client.on('error', () => undefined));
  return pool;
}

export async function withTransaction<T>(pool: Pool, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let broken = false;
  const onError = () => {
    broken = true;
  };
  client.on('error', onError);
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // the connection is broken; the original error is more useful
      broken = true;
    }
    throw err;
  } finally {
    client.off('error', onError);
    client.release(broken); // a broken connection is discarded, not handed to the next request
  }
}

export async function one<T extends QueryResultRow>(
  db: Db,
  sql: string,
  params: unknown[] = [],
): Promise<T | undefined> {
  const res = await db.query<T>(sql, params);
  return res.rows[0];
}

export const isPgError = (err: unknown, code: string, constraint?: string): boolean => {
  const e = err as { code?: string; constraint?: string } | null;
  return !!e && e.code === code && (constraint === undefined || e.constraint === constraint);
};
