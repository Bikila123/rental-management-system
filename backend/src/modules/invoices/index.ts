import type { AppModule } from '../../core/module.js';
import { invoiceRouter } from './invoice.routes.js';

export const invoiceModule: AppModule = { name: 'invoices', basePath: '/invoices', router: invoiceRouter };
