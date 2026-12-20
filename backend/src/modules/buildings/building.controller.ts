import type { Request, Response } from 'express';
import { idParams } from '../../core/validation.js';
import { getAuth } from '../auth/auth.middleware.js';
import * as service from './building.service.js';
import { createBuildingSchema, listBuildingsQuery, updateBuildingSchema } from './building.validation.js';

export async function list(req: Request, res: Response) {
  res.json(await service.listBuildings(getAuth(req).organizationId, listBuildingsQuery.parse(req.query)));
}

export async function get(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  res.json({ data: await service.getBuilding(getAuth(req).organizationId, id) });
}

export async function create(req: Request, res: Response) {
  const input = createBuildingSchema.parse(req.body);
  res.status(201).json({ data: await service.createBuilding(getAuth(req).organizationId, input) });
}

export async function update(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  const input = updateBuildingSchema.parse(req.body);
  res.json({ data: await service.updateBuilding(getAuth(req).organizationId, id, input) });
}

export async function remove(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  await service.deleteBuilding(getAuth(req).organizationId, id);
  res.status(204).end();
}
