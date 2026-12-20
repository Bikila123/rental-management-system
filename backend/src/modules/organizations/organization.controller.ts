import type { Request, Response } from 'express';
import { getAuth } from '../auth/auth.middleware.js';
import * as service from './organization.service.js';
import { changePlanSchema, updateOrganizationSchema } from './organization.validation.js';

export async function get(req: Request, res: Response) {
  res.json({ data: await service.getOrganization(getAuth(req).organizationId) });
}

export async function update(req: Request, res: Response) {
  const input = updateOrganizationSchema.parse(req.body);
  res.json({ data: await service.updateOrganization(getAuth(req).organizationId, input) });
}

export async function usage(req: Request, res: Response) {
  res.json({ data: await service.getUsage(getAuth(req).organizationId) });
}

export async function changePlan(req: Request, res: Response) {
  const { plan } = changePlanSchema.parse(req.body);
  res.json({ data: await service.changePlan(getAuth(req).organizationId, plan) });
}
