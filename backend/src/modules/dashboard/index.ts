import type { AppModule } from '../../core/module.js';
import { dashboardRouter } from './dashboard.routes.js';

export const dashboardModule: AppModule = { name: 'dashboard', basePath: '/dashboard', router: dashboardRouter };
