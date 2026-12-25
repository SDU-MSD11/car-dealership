import type { Pool } from 'pg';
import { logger } from '../logger';
import { RESET_RETENTION_MS } from './auth.service';

export const SWEEP_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Deletes expired sessions and password reset rows older than RESET_RETENTION_MS. Reset rows are kept far
 * longer than they are usable because they are also the per-account throttle counters (A5): purging
 * recent ones would refill the budget. `now` is injectable for tests.
 */
export async function purgeExpired(pool: Pool, now: Date = new Date()): Promise<{ sessions: number; resets: number }> {
  const sessions = await pool.query('DELETE FROM sessions WHERE expires_at < $1', [now]);
  const resets = await pool.query('DELETE FROM password_resets WHERE created_at < $1', [
    new Date(now.getTime() - RESET_RETENTION_MS),
  ]);
  return { sessions: sessions.rowCount ?? 0, resets: resets.rowCount ?? 0 };
}

/** Runs `task` once now and then every `intervalMs`. The timer is unref'd; call the result on shutdown. */
export function startSweeper(task: () => Promise<unknown>, intervalMs = SWEEP_INTERVAL_MS): () => void {
  let running = false;
  const run = () => {
    if (running) return; // never overlap with a slow previous run
    running = true;
    task()
      .catch((err) => logger.error('Housekeeping sweep failed', err))
      .finally(() => {
        running = false;
      });
  };
  run();
  const timer = setInterval(run, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
