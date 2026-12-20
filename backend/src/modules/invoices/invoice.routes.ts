import { Router } from 'express';
import { authenticate, authorize, Roles } from '../auth/auth.middleware.js';
import * as controller from './invoice.controller.js';

export const invoiceRouter = Router();

invoiceRouter.use(authenticate);
invoiceRouter.get('/', controller.list);
invoiceRouter.post('/', authorize(...Roles.billing), controller.create);
invoiceRouter.post('/generate', authorize(...Roles.billing), controller.generate);
invoiceRouter.get('/:id', controller.get);
invoiceRouter.post('/:id/void', authorize(...Roles.billing), controller.voidInvoice);
