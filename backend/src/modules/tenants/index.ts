import type { AppModule } from '../../core/module.js';
import { tenantRouter } from './tenant.routes.js';

export const tenantModule: AppModule = { name: 'tenants', basePath: '/tenants', router: tenantRouter };
