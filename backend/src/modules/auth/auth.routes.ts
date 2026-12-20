import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import * as controller from './auth.controller.js';
import { authenticate } from './auth.middleware.js';

const credentialsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, please try again later' } },
});

export const authRouter = Router();

authRouter.post('/register', credentialsLimiter, controller.register);
authRouter.post('/login', credentialsLimiter, controller.login);
authRouter.post('/logout', controller.logout);
authRouter.get('/me', authenticate, controller.me);
authRouter.patch('/me', authenticate, controller.updateProfile);
authRouter.post('/change-password', authenticate, controller.changePassword);
