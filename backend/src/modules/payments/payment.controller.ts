import type { Request, Response } from 'express';
import { idParams } from '../../core/validation.js';
import { getAuth } from '../auth/auth.middleware.js';
import * as service from './payment.service.js';
import { listPaymentsQuery, recordPaymentSchema } from './payment.validation.js';

export async function list(req: Request, res: Response) {
  res.json(await service.listPayments(getAuth(req).organizationId, listPaymentsQuery.parse(req.query)));
}

export async function create(req: Request, res: Response) {
  const input = recordPaymentSchema.parse(req.body);
  res.status(201).json({ data: await service.recordPayment(getAuth(req), input) });
}

export async function remove(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  await service.deletePayment(getAuth(req).organizationId, id);
  res.status(204).end();
}
