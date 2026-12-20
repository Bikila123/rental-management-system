import { index, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { id, money, timestamps } from '../../db/columns.js';
import { buildings } from '../buildings/building.model.js';
import { organizations } from '../organizations/organization.model.js';
import { rooms } from '../rooms/room.model.js';
import { tenants } from '../tenants/tenant.model.js';

export const maintenanceCategoryEnum = pgEnum('maintenance_category', [
  'ELECTRICAL',
  'PLUMBING',
  'HVAC',
  'CLEANING',
  'SECURITY',
  'STRUCTURAL',
  'ELEVATOR',
  'OTHER',
]);
export const maintenancePriorityEnum = pgEnum('maintenance_priority', ['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
export const maintenanceStatusEnum = pgEnum('maintenance_status', ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CANCELLED']);

export const maintenanceRequests = pgTable(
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
    title: text().notNull(),
    description: text(),
    category: maintenanceCategoryEnum().notNull().default('OTHER'),
    priority: maintenancePriorityEnum().notNull().default('MEDIUM'),
    status: maintenanceStatusEnum().notNull().default('OPEN'),
    cost: money(),
    resolvedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (table) => [index().on(table.organizationId, table.status)],
);

export type MaintenanceRequest = typeof maintenanceRequests.$inferSelect;
