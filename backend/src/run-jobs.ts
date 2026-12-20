/**
 * Runs every module's scheduled job once, then exits. For hosts that stop idle
 * apps (such as cPanel/Passenger), run this from cron and set JOBS_ENABLED=false.
 *   node dist/run-jobs.js
 */
import { closeDatabase } from './db/client.js';
import { modules } from './modules/index.js';

const log = (message: string) => console.log(`${new Date().toISOString()} ${message}`);

let failed = false;
for (const job of modules.flatMap((module) => module.jobs ?? [])) {
  const started = Date.now();
  try {
    await job.run();
    log(`[job:${job.name}] done in ${Date.now() - started} ms`);
  } catch (error) {
    failed = true;
    console.error(`${new Date().toISOString()} [job:${job.name}] failed`, error);
  }
}

await closeDatabase();
process.exitCode = failed ? 1 : 0;
