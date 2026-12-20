import { z } from 'zod';
import { optionalEmail, optionalText, paginationQuery } from '../../core/validation.js';
import { businessCategoryEnum } from './tenant.model.js';

const tenantFields = z.object({
  businessName: z.string().trim().min(2).max(160),
  businessCategory: z.enum(businessCategoryEnum.enumValues),
  contactPerson: optionalText(120),
  phone: optionalText(40),
  email: optionalEmail,
  taxId: optionalText(60),
  tradeLicenseNumber: optionalText(60),
  notes: optionalText(2000),
});

export const createTenantSchema = tenantFields.extend({
  businessCategory: tenantFields.shape.businessCategory.default('OTHER'),
});
export const updateTenantSchema = tenantFields.partial();

export const listTenantsQuery = paginationQuery.extend({
  category: z.enum(businessCategoryEnum.enumValues).optional(),
  /** `active` = has an active lease, `inactive` = none. */
  status: z.enum(['active', 'inactive']).optional(),
});

export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;
export type ListTenantsQuery = z.infer<typeof listTenantsQuery>;
