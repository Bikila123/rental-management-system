import type { AppModule } from '../../core/module.js';
import { userRouter } from './user.routes.js';

export const userModule: AppModule = { name: 'users', basePath: '/users', router: userRouter };
