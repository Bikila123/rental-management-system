import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      // Set TEST_DATABASE_URL to run the suite against a real (empty) PostgreSQL database.
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'pglite://memory',
      JWT_SECRET: 'test-secret-that-is-long-enough',
      JOBS_ENABLED: 'false',
    },
    // A shared PostgreSQL database must not be migrated by several workers at once.
    fileParallelism: !process.env.TEST_DATABASE_URL,
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
