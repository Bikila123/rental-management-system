import { Router } from 'express';
import { authenticate, authorize, Roles } from '../auth/auth.middleware.js';
import * as controller from './user.controller.js';

export const userRouter = Router();

userRouter.use(authenticate);
userRouter.get('/', controller.list);
userRouter.post('/', authorize(...Roles.admins), controller.create);
userRouter.patch('/:id', authorize(...Roles.admins), controller.update);
