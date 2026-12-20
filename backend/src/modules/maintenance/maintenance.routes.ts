import { Router } from 'express';
import { authenticate, authorize, Roles } from '../auth/auth.middleware.js';
import * as controller from './maintenance.controller.js';

export const maintenanceRouter = Router();

maintenanceRouter.use(authenticate);
maintenanceRouter.get('/', controller.list);
maintenanceRouter.post('/', authorize(...Roles.propertyManagers), controller.create);
maintenanceRouter.patch('/:id', authorize(...Roles.propertyManagers), controller.update);
maintenanceRouter.delete('/:id', authorize(...Roles.propertyManagers), controller.remove);
