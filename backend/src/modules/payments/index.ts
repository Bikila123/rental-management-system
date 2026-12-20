import type { AppModule } from '../../core/module.js';
import { paymentRouter } from './payment.routes.js';

export const paymentModule: AppModule = { name: 'payments', basePath: '/payments', router: paymentRouter };
