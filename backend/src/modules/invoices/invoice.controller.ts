import type { Request, Response } from 'express';
import { idParams } from '../../core/validation.js';
import { getAuth } from '../auth/auth.middleware.js';
import * as service from './invoice.service.js';
import { createInvoiceSchema, generateInvoicesSchema, listInvoicesQuery } from './invoice.validation.js';

export async function list(req: Request, res: Response) {
  res.json(await service.listInvoices(getAuth(req).organizationId, listInvoicesQuery.parse(req.query)));
}

export async function get(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  res.json({ data: await service.getInvoice(getAuth(req).organizationId, id) });
}

export async function create(req: Request, res: Response) {
  const input = createInvoiceSchema.parse(req.body);
  res.status(201).json({ data: await service.createInvoice(getAuth(req).organizationId, input) });
}

export async function generate(req: Request, res: Response) {
  const { month } = generateInvoicesSchema.parse(req.body);
  res.status(201).json({ data: await service.generateInvoices(getAuth(req).organizationId, month) });
}

export async function voidInvoice(req: Request, res: Response) {
  const { id } = idParams.parse(req.params);
  res.json({ data: await service.voidInvoice(getAuth(req).organizationId, id) });
}
