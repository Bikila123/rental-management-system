import { Router } from 'express';
import { authenticate, authorize, Roles } from '../auth/auth.middleware.js';
import * as controller from './room.controller.js';

export const roomRouter = Router();

roomRouter.use(authenticate);
roomRouter.get('/', controller.list);
roomRouter.post('/', authorize(...Roles.propertyManagers), controller.create);
roomRouter.post('/bulk', authorize(...Roles.propertyManagers), controller.bulkCreate);
roomRouter.get('/:id', controller.get);
roomRouter.patch('/:id', authorize(...Roles.propertyManagers), controller.update);
roomRouter.delete('/:id', authorize(...Roles.propertyManagers), controller.remove);
