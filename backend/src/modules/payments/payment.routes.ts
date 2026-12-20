import { Router } from 'express';
import { authenticate, authorize, Roles } from '../auth/auth.middleware.js';
import * as controller from './payment.controller.js';

export const paymentRouter = Router();

paymentRouter.use(authenticate);
paymentRouter.get('/', controller.list);
paymentRouter.post('/', authorize(...Roles.billing), controller.create);
paymentRouter.delete('/:id', authorize(...Roles.admins), controller.remove);
