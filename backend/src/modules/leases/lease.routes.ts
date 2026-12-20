import { Router } from 'express';
import { authenticate, authorize, Roles } from '../auth/auth.middleware.js';
import * as controller from './lease.controller.js';

export const leaseRouter = Router();

leaseRouter.use(authenticate);
leaseRouter.get('/', controller.list);
leaseRouter.get('/:id', controller.get);
leaseRouter.post('/', authorize(...Roles.propertyManagers), controller.create);
leaseRouter.patch('/:id', authorize(...Roles.propertyManagers), controller.update);
leaseRouter.post('/:id/terminate', authorize(...Roles.propertyManagers), controller.terminate);
