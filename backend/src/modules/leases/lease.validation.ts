import { z } from 'zod';
import { amount, isoDate, optionalText, paginationQuery } from '../../core/validation.js';
import { leaseStatusEnum } from './lease.model.js';

export const BILLING_CYCLES = [1, 3, 6, 12] as const;

const billingCycleMonths = z.coerce
  .number()
  .int()
  .refine((value) => (BILLING_CYCLES as readonly number[]).includes(value), 'Billing cycle must be 1, 3, 6 or 12 months');
const paymentDueDays = z.coerce.number().int().min(0).max(90);

export const createLeaseSchema = z
  .object({
    roomId: z.uuid(),
    tenantId: z.uuid(),
    startDate: isoDate,
    endDate: isoDate,
    /** Defaults to the room's asking rent. */
    monthlyRent: amount.optional(),
    serviceCharge: amount.default(0),
    securityDeposit: amount.default(0),
    billingCycleMonths: billingCycleMonths.default(1),
    paymentDueDays: paymentDueDays.default(5),
    notes: optionalText(2000),
  })
  .refine((lease) => lease.endDate > lease.startDate, { path: ['endDate'], message: 'End date must be after start date' });

export const updateLeaseSchema = z
  .object({
    endDate: isoDate,
    monthlyRent: amount,
    serviceCharge: amount,
    securityDeposit: amount,
    billingCycleMonths,
    paymentDueDays,
    notes: optionalText(2000),
  })
  .partial();

export const terminateLeaseSchema = z.object({
  terminationDate: isoDate.optional(),
  reason: optionalText(1000),
});

export const listLeasesQuery = paginationQuery.extend({
  status: z.enum(leaseStatusEnum.enumValues).optional(),
  tenantId: z.uuid().optional(),
  roomId: z.uuid().optional(),
  buildingId: z.uuid().optional(),
  /** Active leases ending within this many days. */
  expiringWithinDays: z.coerce.number().int().min(1).max(366).optional(),
});

export type CreateLeaseInput = z.infer<typeof createLeaseSchema>;
export type UpdateLeaseInput = z.infer<typeof updateLeaseSchema>;
export type TerminateLeaseInput = z.infer<typeof terminateLeaseSchema>;
export type ListLeasesQuery = z.infer<typeof listLeasesQuery>;
