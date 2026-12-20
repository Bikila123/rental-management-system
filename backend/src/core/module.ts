import type { Router } from 'express';

export interface ScheduledJob {
  name: string;
  /** How often the job runs, in milliseconds. */
  intervalMs: number;
  /** Run once immediately when the server starts. */
  runOnStart?: boolean;
  run: () => Promise<void>;
}

/**
 * A self-contained feature module. Each module owns its data model, validation,
 * business logic, HTTP layer and optional background jobs, and is registered in
 * `src/modules/index.ts`.
 */
export interface AppModule {
  name: string;
  /** Mount path relative to the API prefix, e.g. `/buildings`. */
  basePath: string;
  router: Router;
  jobs?: ScheduledJob[];
}
