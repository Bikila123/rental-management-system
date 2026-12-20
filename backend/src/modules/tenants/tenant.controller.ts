import type { Request, Response } from 'express';
import { idParams } from '../../core/validation.js';
import { getAuth } from '../auth/auth.middleware.js';
import * as service from './tenant.service.js';
import { createTenantSchema, listTenantsQuery, updateTenantSchema } from './tenant.validation.js';

export async function list(req: Request, res: Response) {
  res.json(await service.listTenants(getAuth(req).organizationId, listTenantsQuery.parse(req.query)));
}

export async function get(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  res.json({ data: await service.getTenant(getAuth(req).organizationId, id) });
}

export async function create(req: Request, res: Response) {
  const input = createTenantSchema.parse(req.body);
  res.status(201).json({ data: await service.createTenant(getAuth(req).organizationId, input) });
}

export async function update(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  const input = updateTenantSchema.parse(req.body);
  res.json({ data: await service.updateTenant(getAuth(req).organizationId, id, input) });
}

export async function remove(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  await service.deleteTenant(getAuth(req).organizationId, id);
  res.status(204).end();
}
