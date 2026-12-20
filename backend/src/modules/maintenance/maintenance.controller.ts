import type { Request, Response } from 'express';
import { idParams } from '../../core/validation.js';
import { getAuth } from '../auth/auth.middleware.js';
import * as service from './maintenance.service.js';
import { createMaintenanceSchema, listMaintenanceQuery, updateMaintenanceSchema } from './maintenance.validation.js';

export async function list(req: Request, res: Response) {
  res.json(await service.listRequests(getAuth(req).organizationId, listMaintenanceQuery.parse(req.query)));
}

export async function create(req: Request, res: Response) {
  const input = createMaintenanceSchema.parse(req.body);
  res.status(201).json({ data: await service.createRequest(getAuth(req).organizationId, input) });
}

export async function update(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  const input = updateMaintenanceSchema.parse(req.body);
  res.json({ data: await service.updateRequest(getAuth(req).organizationId, id, input) });
}

export async function remove(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  await service.deleteRequest(getAuth(req).organizationId, id);
  res.status(204).end();
}
