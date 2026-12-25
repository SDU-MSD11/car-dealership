import { EventEmitter } from 'node:events';
import type { Pool, PoolClient } from 'pg';
import { createPool, withTransaction } from '../src/db/pool';

/** A fake client: records queries and lets a test fail chosen statements. */
class FakeClient extends EventEmitter {
  queries: string[] = [];
  released: unknown[] = [];
  failOn: Record<string, Error> = {};
  async query(sql: string) {
    this.queries.push(sql);
    if (this.failOn[sql]) throw this.failOn[sql];
    return { rows: [], rowCount: 0 };
  }
  release(arg?: unknown) {
    this.released.push(arg);
  }
}

const poolOf = (client: FakeClient) => ({ connect: async () => client }) as unknown as Pool;
const run = (client: FakeClient, fn: (c: PoolClient) => Promise<unknown>) => withTransaction(poolOf(client), fn);

describe('withTransaction', () => {
  it('commits and releases a healthy client back to the pool', async () => {
    const client = new FakeClient();
    await expect(run(client, async () => 'ok')).resolves.toBe('ok');
    expect(client.queries).toEqual(['BEGIN', 'COMMIT']);
    expect(client.released).toEqual([false]);
    expect(client.listenerCount('error')).toBe(0);
  });

  it('rolls back and still releases a healthy client when the callback throws', async () => {
    const client = new FakeClient();
    await expect(run(client, async () => { throw new Error('boom'); })).rejects.toThrow('boom');
    expect(client.queries).toEqual(['BEGIN', 'ROLLBACK']);
    expect(client.released).toEqual([false]);
  });

  it('discards a client whose connection broke during the transaction (error event)', async () => {
    const client = new FakeClient();
    await run(client, async () => {
      client.emit('error', new Error('terminating connection'));
    });
    expect(client.released).toEqual([true]);
  });

  it('discards the client when ROLLBACK fails, and rethrows the original error', async () => {
    const client = new FakeClient();
    client.failOn.ROLLBACK = new Error('connection lost');
    await expect(run(client, async () => { throw new Error('original'); })).rejects.toThrow('original');
    expect(client.released).toEqual([true]);
  });
});

describe('createPool error listeners', () => {
  it('survives an error on an idle client and on a checked-out client', async () => {
    const pool = createPool('postgres://u:p@127.0.0.1:1/none', 1);
    try {
      expect(() => pool.emit('error', new Error('idle client died'), {})).not.toThrow();
      const client = new EventEmitter();
      pool.emit('connect', client);
      expect(() => client.emit('error', new Error('checked-out client died'))).not.toThrow();
    } finally {
      await pool.end();
    }
  });
});
