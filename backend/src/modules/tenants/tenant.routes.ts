import { Router } from 'express';
import { authenticate, authorize, Roles } from '../auth/auth.middleware.js';
import * as controller from './tenant.controller.js';

export const tenantRouter = Router();

tenantRouter.use(authenticate);
tenantRouter.get('/', controller.list);
tenantRouter.get('/:id', controller.get);
tenantRouter.post('/', authorize(...Roles.propertyManagers), controller.create);
tenantRouter.patch('/:id', authorize(...Roles.propertyManagers), controller.update);
tenantRouter.delete('/:id', authorize(...Roles.propertyManagers), controller.remove);
