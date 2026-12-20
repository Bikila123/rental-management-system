import { int, mysqlTable, text, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { id, timestamps, uuid } from '../../db/columns.js';
import { organizations } from '../organizations/organization.model.js';

/** A business-center building that contains rentable rooms. */
export const buildings = mysqlTable(
  'buildings',
  {
    id: id(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar({ length: 120 }).notNull(),
    code: varchar({ length: 20 }),
    address: varchar({ length: 300 }),
    city: varchar({ length: 120 }),
    /** Floors above ground (ground floor counts as floor 0). */
    floorsCount: int().notNull().default(1),
    basementFloors: int().notNull().default(0),
    description: text(),
    ...timestamps,
  },
  (table) => [uniqueIndex('buildings_organization_name_unique').on(table.organizationId, table.name)],
);

export type Building = typeof buildings.$inferSelect;
