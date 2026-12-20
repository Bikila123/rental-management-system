import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      // A MySQL 8 server is required. The database is dropped and recreated by the tests,
      // so its name must contain "test".
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'mysql://rental:rental@localhost:3306/rental_test?allowPublicKeyRetrieval=true',
      JWT_SECRET: 'test-secret-that-is-long-enough',
      JOBS_ENABLED: 'false',
    },
    // Test files share one database, which each file recreates: run them one at a time.
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
