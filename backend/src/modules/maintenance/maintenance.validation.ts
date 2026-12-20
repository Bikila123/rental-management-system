import { z } from 'zod';
import { amount, optionalText, paginationQuery } from '../../core/validation.js';
import {
  maintenanceCategoryEnum,
  maintenancePriorityEnum,
  maintenanceStatusEnum,
} from './maintenance.model.js';

export const createMaintenanceSchema = z.object({
  buildingId: z.uuid(),
  roomId: z.uuid().nullish(),
  tenantId: z.uuid().nullish(),
  title: z.string().trim().min(3).max(160),
  description: optionalText(4000),
  category: z.enum(maintenanceCategoryEnum.enumValues).default('OTHER'),
  priority: z.enum(maintenancePriorityEnum.enumValues).default('MEDIUM'),
});

export const updateMaintenanceSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: optionalText(4000),
    category: z.enum(maintenanceCategoryEnum.enumValues),
    priority: z.enum(maintenancePriorityEnum.enumValues),
    status: z.enum(maintenanceStatusEnum.enumValues),
    cost: amount.nullable(),
  })
  .partial();

export const listMaintenanceQuery = paginationQuery.extend({
  status: z.enum([...maintenanceStatusEnum.enumValues, 'ACTIVE']).optional(),
  priority: z.enum(maintenancePriorityEnum.enumValues).optional(),
  buildingId: z.uuid().optional(),
  roomId: z.uuid().optional(),
});

export type CreateMaintenanceInput = z.infer<typeof createMaintenanceSchema>;
export type UpdateMaintenanceInput = z.infer<typeof updateMaintenanceSchema>;
export type ListMaintenanceQuery = z.infer<typeof listMaintenanceQuery>;
