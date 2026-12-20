import { boolean, index, mysqlEnum, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { id, timestamps, utcDatetime, uuid } from '../../db/columns.js';
import { organizations } from '../organizations/organization.model.js';

export const userRoles = ['OWNER', 'ADMIN', 'MANAGER', 'ACCOUNTANT'] as const;

export const users = mysqlTable(
  'users',
  {
    id: id(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar({ length: 120 }).notNull(),
    email: varchar({ length: 254 }).notNull().unique(),
    passwordHash: varchar({ length: 100 }).notNull(),
    role: mysqlEnum(userRoles).notNull().default('MANAGER'),
    isActive: boolean().notNull().default(true),
    lastLoginAt: utcDatetime(),
    ...timestamps,
  },
  (table) => [index('users_organization_idx').on(table.organizationId)],
);

export type User = typeof users.$inferSelect;
export type UserRole = (typeof userRoles)[number];
