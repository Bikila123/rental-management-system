import type { AppModule } from '../../core/module.js';
import { authRouter } from './auth.routes.js';

export const authModule: AppModule = { name: 'auth', basePath: '/auth', router: authRouter };
