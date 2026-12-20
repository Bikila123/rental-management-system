import { Router } from 'express';
import { authenticate, authorize, Roles } from '../auth/auth.middleware.js';
import * as controller from './organization.controller.js';

export const organizationRouter = Router();

organizationRouter.use(authenticate);
organizationRouter.get('/', controller.get);
organizationRouter.patch('/', authorize(...Roles.admins), controller.update);
organizationRouter.get('/usage', controller.usage);
organizationRouter.put('/plan', authorize('OWNER'), controller.changePlan);
