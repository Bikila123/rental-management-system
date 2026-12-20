import { z } from 'zod';
import { isoDate, optionalText, paginationQuery, positiveAmount } from '../../core/validation.js';
import { paymentMethodEnum } from './payment.model.js';

export const recordPaymentSchema = z.object({
  invoiceId: z.uuid(),
  amount: positiveAmount,
  paidOn: isoDate,
  method: z.enum(paymentMethodEnum.enumValues).default('CASH'),
  reference: optionalText(120),
  notes: optionalText(1000),
});

export const listPaymentsQuery = paginationQuery.extend({
  tenantId: z.uuid().optional(),
  invoiceId: z.uuid().optional(),
  method: z.enum(paymentMethodEnum.enumValues).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuery>;
