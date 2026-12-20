import type { AppModule } from '../core/module.js';
import { authModule } from './auth/index.js';
import { buildingModule } from './buildings/index.js';
import { dashboardModule } from './dashboard/index.js';
import { invoiceModule } from './invoices/index.js';
import { leaseModule } from './leases/index.js';
import { maintenanceModule } from './maintenance/index.js';
import { organizationModule } from './organizations/index.js';
import { paymentModule } from './payments/index.js';
import { roomModule } from './rooms/index.js';
import { tenantModule } from './tenants/index.js';
import { userModule } from './users/index.js';

/** Every feature module of the API. Add a module here to mount its routes and jobs. */
export const modules: AppModule[] = [
  authModule,
  organizationModule,
  userModule,
  buildingModule,
  roomModule,
  tenantModule,
  leaseModule,
  invoiceModule,
  paymentModule,
  maintenanceModule,
  dashboardModule,
];
