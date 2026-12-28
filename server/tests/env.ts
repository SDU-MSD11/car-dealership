import { testDatabaseUrl } from './testDb';

// Runs before every test file: point everything at the test database and keep tests quiet and unthrottled.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testDatabaseUrl();
process.env.RATE_LIMIT_ENABLED = 'false';
