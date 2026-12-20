import { z } from 'zod';
import { amount, isoDate, optionalText, paginationQuery } from '../../core/validation.js';

export const invoiceItemSchema = z.object({
  description: z.string().trim().min(1).max(300),
  quantity: z.coerce
    .number()
    .positive()
    .max(100_000)
    .transform((value) => Math.round(value * 100) / 100)
    .default(1),
  unitPrice: amount,
});

export const createInvoiceSchema = z
  .object({
    tenantId: z.uuid(),
    leaseId: z.uuid().nullish(),
    issueDate: isoDate,
    dueDate: isoDate,
    items: z.array(invoiceItemSchema).min(1).max(50),
    /** Apply the organization's tax rate. */
    applyTax: z.boolean().default(true),
    notes: optionalText(2000),
  })
  .refine((invoice) => invoice.dueDate >= invoice.issueDate, {
    path: ['dueDate'],
    message: 'Due date cannot be before the issue date',
  });

export const generateInvoicesSchema = z.object({
  /** Billing month, YYYY-MM. */
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use the YYYY-MM format'),
});

export const listInvoicesQuery = paginationQuery.extend({
  status: z.enum(['ISSUED', 'PARTIALLY_PAID', 'PAID', 'VOID', 'OVERDUE', 'OUTSTANDING']).optional(),
  tenantId: z.uuid().optional(),
  leaseId: z.uuid().optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuery>;
