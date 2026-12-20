import type { AppModule } from '../../core/module.js';
import { leaseRouter } from './lease.routes.js';
import { processLeaseLifecycle } from './lease.service.js';

export const leaseModule: AppModule = {
  name: 'leases',
  basePath: '/leases',
  router: leaseRouter,
  jobs: [
    {
      name: 'lease-lifecycle',
      intervalMs: 60 * 60 * 1000,
      runOnStart: true,
      run: processLeaseLifecycle,
    },
  ],
};
