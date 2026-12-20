import { z } from 'zod';
import { paginationQuery } from '../../core/validation.js';

/** OWNER is only assigned at sign-up and cannot be granted through the API. */
const assignableRole = z.enum(['ADMIN', 'MANAGER', 'ACCOUNTANT']);

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
  role: assignableRole.default('MANAGER'),
});

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    role: assignableRole,
    isActive: z.boolean(),
    password: z.string().min(8).max(128),
  })
  .partial();

export const listUsersQuery = paginationQuery;

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
