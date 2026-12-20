import { Router } from 'express';
import { authenticate, authorize, Roles } from '../auth/auth.middleware.js';
import * as controller from './building.controller.js';

export const buildingRouter = Router();

buildingRouter.use(authenticate);
buildingRouter.get('/', controller.list);
buildingRouter.get('/:id', controller.get);
buildingRouter.post('/', authorize(...Roles.propertyManagers), controller.create);
buildingRouter.patch('/:id', authorize(...Roles.propertyManagers), controller.update);
buildingRouter.delete('/:id', authorize(...Roles.admins), controller.remove);
