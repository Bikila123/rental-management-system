import { z } from 'zod';
import { amount, optionalText, paginationQuery } from '../../core/validation.js';
import { roomStatusEnum, roomTypeEnum } from './room.model.js';

const roomNumber = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[A-Za-z0-9][A-Za-z0-9 ./-]*$/, 'Use letters, numbers, spaces, dots, slashes or dashes');
const floor = z.coerce.number().int().min(-10).max(199);
const area = z.coerce.number().min(0).max(1_000_000).nullish();

export const createRoomSchema = z.object({
  buildingId: z.uuid(),
  roomNumber,
  floor: floor.default(0),
  type: z.enum(roomTypeEnum.enumValues).default('SHOP'),
  areaSqm: area,
  monthlyRent: amount.default(0),
  description: optionalText(1000),
});

export const bulkCreateRoomsSchema = z.object({
  buildingId: z.uuid(),
  floor,
  /** First room number in the sequence, e.g. 201. */
  startNumber: z.coerce.number().int().min(0).max(999_999),
  count: z.coerce.number().int().min(1).max(200),
  /** Optional prefix such as "G-" or "A". */
  prefix: z
    .string()
    .trim()
    .max(10)
    .regex(/^[A-Za-z0-9./-]*$/)
    .default(''),
  type: z.enum(roomTypeEnum.enumValues).default('SHOP'),
  areaSqm: area,
  monthlyRent: amount.default(0),
});

export const updateRoomSchema = z
  .object({
    roomNumber,
    floor,
    type: z.enum(roomTypeEnum.enumValues),
    areaSqm: area,
    monthlyRent: amount,
    description: optionalText(1000),
    /** Only VACANT <-> MAINTENANCE can be set manually; the rest follow the leases. */
    status: z.enum(['VACANT', 'MAINTENANCE']),
  })
  .partial();

export const listRoomsQuery = paginationQuery.extend({
  buildingId: z.uuid().optional(),
  status: z.enum(roomStatusEnum.enumValues).optional(),
  type: z.enum(roomTypeEnum.enumValues).optional(),
  floor: z.coerce.number().int().optional(),
});

export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type BulkCreateRoomsInput = z.infer<typeof bulkCreateRoomsSchema>;
export type UpdateRoomInput = z.infer<typeof updateRoomSchema>;
export type ListRoomsQuery = z.infer<typeof listRoomsQuery>;
