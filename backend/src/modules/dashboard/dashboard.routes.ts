import { Router } from 'express';
import { authenticate, getAuth } from '../auth/auth.middleware.js';
import { getSummary } from './dashboard.service.js';

export const dashboardRouter = Router();

dashboardRouter.use(authenticate);
dashboardRouter.get('/summary', async (req, res) => {
  res.json({ data: await getSummary(getAuth(req).organizationId) });
});
