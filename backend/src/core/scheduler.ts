import type { ScheduledJob } from './module.js';

/** Runs module jobs on fixed intervals. Returns a function that stops them. */
export function startJobs(jobs: ScheduledJob[]): () => void {
  const timers = jobs.map((job) => {
    let running = false;
    const tick = async () => {
      if (running) return;
      running = true;
      try {
        await job.run();
      } catch (error) {
        console.error(`[job:${job.name}] failed`, error);
      } finally {
        running = false;
      }
    };
    if (job.runOnStart) void tick();
    return setInterval(tick, job.intervalMs);
  });
  return () => timers.forEach(clearInterval);
}
