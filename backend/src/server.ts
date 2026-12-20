import { createApp } from './app.js';
import { env } from './config/env.js';
import { startJobs } from './core/scheduler.js';
import { closeDatabase, databaseName, runMigrations } from './db/client.js';
import { modules } from './modules/index.js';

if (env.AUTO_MIGRATE) await runMigrations();

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(
    `Rental Management API listening on http://localhost:${env.PORT} (${env.NODE_ENV}, MySQL database "${databaseName(env.DATABASE_URL)}")`,
  );
});

const stopJobs = env.JOBS_ENABLED ? startJobs(modules.flatMap((module) => module.jobs ?? [])) : () => {};

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down...`);
  stopJobs();
  server.close();
  await closeDatabase();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
