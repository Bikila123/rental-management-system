import type { Request, Response } from 'express';
import { idParams } from '../../core/validation.js';
import { getAuth } from '../auth/auth.middleware.js';
import * as service from './room.service.js';
import { bulkCreateRoomsSchema, createRoomSchema, listRoomsQuery, updateRoomSchema } from './room.validation.js';

export async function list(req: Request, res: Response) {
  res.json(await service.listRooms(getAuth(req).organizationId, listRoomsQuery.parse(req.query)));
}

export async function get(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  res.json({ data: await service.getRoom(getAuth(req).organizationId, id) });
}

export async function create(req: Request, res: Response) {
  const input = createRoomSchema.parse(req.body);
  res.status(201).json({ data: await service.createRoom(getAuth(req).organizationId, input) });
}

export async function bulkCreate(req: Request, res: Response) {
  const input = bulkCreateRoomsSchema.parse(req.body);
  res.status(201).json({ data: await service.bulkCreateRooms(getAuth(req).organizationId, input) });
}

export async function update(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  const input = updateRoomSchema.parse(req.body);
  res.json({ data: await service.updateRoom(getAuth(req).organizationId, id, input) });
}

export async function remove(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  await service.deleteRoom(getAuth(req).organizationId, id);
  res.status(204).end();
}
