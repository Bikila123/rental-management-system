import type { Request, Response } from 'express';
import { idParams } from '../../core/validation.js';
import { getAuth } from '../auth/auth.middleware.js';
import * as service from './lease.service.js';
import { createLeaseSchema, listLeasesQuery, terminateLeaseSchema, updateLeaseSchema } from './lease.validation.js';

export async function list(req: Request, res: Response) {
  res.json(await service.listLeases(getAuth(req).organizationId, listLeasesQuery.parse(req.query)));
}

export async function get(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  res.json({ data: await service.getLease(getAuth(req).organizationId, id) });
}

export async function create(req: Request, res: Response) {
  const input = createLeaseSchema.parse(req.body);
  res.status(201).json({ data: await service.createLease(getAuth(req).organizationId, input) });
}

export async function update(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  const input = updateLeaseSchema.parse(req.body);
  res.json({ data: await service.updateLease(getAuth(req).organizationId, id, input) });
}

export async function terminate(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  const input = terminateLeaseSchema.parse(req.body ?? {});
  res.json({ data: await service.terminateLease(getAuth(req).organizationId, id, input) });
}
