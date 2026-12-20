import type { AppModule } from '../../core/module.js';
import { buildingRouter } from './building.routes.js';

export const buildingModule: AppModule = { name: 'buildings', basePath: '/buildings', router: buildingRouter };
