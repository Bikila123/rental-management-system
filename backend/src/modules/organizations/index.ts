import type { AppModule } from '../../core/module.js';
import { organizationRouter } from './organization.routes.js';

export const organizationModule: AppModule = {
  name: 'organizations',
  basePath: '/organization',
  router: organizationRouter,
};
