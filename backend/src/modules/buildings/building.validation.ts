import { z } from 'zod';
import { optionalText, paginationQuery } from '../../core/validation.js';

const buildingFields = z.object({
  name: z.string().trim().min(2).max(120),
  code: optionalText(20),
  address: optionalText(300),
  city: optionalText(120),
  floorsCount: z.coerce.number().int().min(1).max(200),
  basementFloors: z.coerce.number().int().min(0).max(10),
  description: optionalText(2000),
});

export const createBuildingSchema = buildingFields.extend({
  floorsCount: buildingFields.shape.floorsCount.default(1),
  basementFloors: buildingFields.shape.basementFloors.default(0),
});
export const updateBuildingSchema = buildingFields.partial();
export const listBuildingsQuery = paginationQuery;

export type CreateBuildingInput = z.infer<typeof createBuildingSchema>;
export type UpdateBuildingInput = z.infer<typeof updateBuildingSchema>;
