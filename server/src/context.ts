import type { Pool } from 'pg';
import type { Config } from './config';

/** Everything a route or service needs. `now` is injectable so tests can move the clock. */
export interface AppContext {
  pool: Pool;
  config: Config;
  now: () => Date;
}
