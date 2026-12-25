import { createApp } from './app';
import { loadConfig, loadEnvFile } from './config';
import { createPool } from './db/pool';
import { logger } from './logger';
import { purgeExpired, startSweeper } from './services/maintenance';

async function main() {
  loadEnvFile();
  const config = loadConfig();
  const pool = createPool(config.databaseUrl);
  await pool.query('SELECT 1'); // fail fast when the database is not reachable

  const app = createApp({ pool, config });
  const server = app.listen(config.port, config.host, () => {
    logger.info(`API listening on http://${config.host}:${config.port}/api (${config.nodeEnv})`);
  });

  const stopSweeper = startSweeper(() => purgeExpired(pool));

  const shutdown = () => {
    stopSweeper();
    server.close(() => {
      void pool.end().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  logger.error('Failed to start', err);
  process.exit(1);
});
