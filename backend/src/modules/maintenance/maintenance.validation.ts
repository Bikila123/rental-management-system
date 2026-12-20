import { z } from 'zod';
import { amount, optionalText, paginationQuery } from '../../core/validation.js';
import {
  maintenanceCategories,
  maintenancePriorities,
  maintenanceStatuses,
} from './maintenance.model.js';

export const createMaintenanceSchema = z.object({
  buildingId: z.uuid(),
  roomId: z.uuid().nullish(),
  tenantId: z.uuid().nullish(),
  title: z.string().trim().min(3).max(160),
  description: optionalText(4000),
  category: z.enum(maintenanceCategories).default('OTHER'),
  priority: z.enum(maintenancePriorities).default('MEDIUM'),
});

export const updateMaintenanceSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: optionalText(4000),
    category: z.enum(maintenanceCategories),
    priority: z.enum(maintenancePriorities),
    status: z.enum(maintenanceStatuses),
    cost: amount.nullable(),
  })
  .partial();

export const listMaintenanceQuery = paginationQuery.extend({
  status: z.enum([...maintenanceStatuses, 'ACTIVE']).optional(),
  priority: z.enum(maintenancePriorities).optional(),
  buildingId: z.uuid().optional(),
  roomId: z.uuid().optional(),
});

export type CreateMaintenanceInput = z.infer<typeof createMaintenanceSchema>;
export type UpdateMaintenanceInput = z.infer<typeof updateMaintenanceSchema>;
export type ListMaintenanceQuery = z.infer<typeof listMaintenanceQuery>;
