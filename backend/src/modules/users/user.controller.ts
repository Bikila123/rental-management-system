import type { Request, Response } from 'express';
import { idParams } from '../../core/validation.js';
import { getAuth } from '../auth/auth.middleware.js';
import * as service from './user.service.js';
import { createUserSchema, listUsersQuery, updateUserSchema } from './user.validation.js';

export async function list(req: Request, res: Response) {
  res.json(await service.listUsers(getAuth(req).organizationId, listUsersQuery.parse(req.query)));
}

export async function create(req: Request, res: Response) {
  res.status(201).json({ data: await service.createUser(getAuth(req), createUserSchema.parse(req.body)) });
}

export async function update(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  res.json({ data: await service.updateUser(getAuth(req), id, updateUserSchema.parse(req.body)) });
}
