import { index, mysqlEnum, mysqlTable, text, varchar } from 'drizzle-orm/mysql-core';
import { id, money, timestamps, utcDatetime, uuid } from '../../db/columns.js';
import { buildings } from '../buildings/building.model.js';
import { organizations } from '../organizations/organization.model.js';
import { rooms } from '../rooms/room.model.js';
import { tenants } from '../tenants/tenant.model.js';

export const maintenanceCategories = [
  'ELECTRICAL',
  'PLUMBING',
  'HVAC',
  'CLEANING',
  'SECURITY',
  'STRUCTURAL',
  'ELEVATOR',
  'OTHER',
] as const;
export const maintenancePriorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export const maintenanceStatuses = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CANCELLED'] as const;

export const maintenanceRequests = mysqlTable(
  'maintenance_requests',
  {
    id: id(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    buildingId: uuid()
      .notNull()
      .references(() => buildings.id, { onDelete: 'cascade' }),
    roomId: uuid().references(() => rooms.id, { onDelete: 'set null' }),
    tenantId: uuid().references(() => tenants.id, { onDelete: 'set null' }),
    title: varchar({ length: 160 }).notNull(),
    description: text(),
    category: mysqlEnum(maintenanceCategories).notNull().default('OTHER'),
    priority: mysqlEnum(maintenancePriorities).notNull().default('MEDIUM'),
    status: mysqlEnum(maintenanceStatuses).notNull().default('OPEN'),
    cost: money(),
    resolvedAt: utcDatetime(),
    ...timestamps,
  },
  (table) => [index('maintenance_organization_status_idx').on(table.organizationId, table.status)],
);

export type MaintenanceRequest = typeof maintenanceRequests.$inferSelect;
