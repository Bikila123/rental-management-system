import type { AppModule } from '../../core/module.js';
import { roomRouter } from './room.routes.js';

export const roomModule: AppModule = { name: 'rooms', basePath: '/rooms', router: roomRouter };
