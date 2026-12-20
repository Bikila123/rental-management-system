import { z } from 'zod';
import { optionalEmail, optionalText } from '../../core/validation.js';
import { subscriptionPlanEnum } from './organization.model.js';

export const updateOrganizationSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    currency: z
      .string()
      .trim()
      .length(3)
      .transform((value) => value.toUpperCase()),
    taxRate: z.coerce.number().min(0).max(100),
    invoicePrefix: z
      .string()
      .trim()
      .min(1)
      .max(10)
      .regex(/^[A-Za-z0-9-]+$/, 'Use letters, numbers and dashes only')
      .transform((value) => value.toUpperCase()),
    email: optionalEmail,
    phone: optionalText(40),
    address: optionalText(300),
  })
  .partial();

export const changePlanSchema = z.object({ plan: z.enum(subscriptionPlanEnum.enumValues) });

export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
