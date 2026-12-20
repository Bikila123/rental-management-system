import type { AppModule } from '../../core/module.js';
import { maintenanceRouter } from './maintenance.routes.js';

export const maintenanceModule: AppModule = {
  name: 'maintenance',
  basePath: '/maintenance',
  router: maintenanceRouter,
};
