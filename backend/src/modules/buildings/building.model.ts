import { integer, pgTable, text, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { id, timestamps } from '../../db/columns.js';
import { organizations } from '../organizations/organization.model.js';

/** A business-center building that contains rentable rooms. */
export const buildings = pgTable(
  'buildings',
  {
    id: id(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    code: varchar({ length: 20 }),
    address: text(),
    city: text(),
    /** Floors above ground (ground floor counts as floor 0). */
    floorsCount: integer().notNull().default(1),
    basementFloors: integer().notNull().default(0),
    description: text(),
    ...timestamps,
  },
  (table) => [uniqueIndex().on(table.organizationId, table.name)],
);

export type Building = typeof buildings.$inferSelect;
