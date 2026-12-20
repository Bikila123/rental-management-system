import { decimal, index, int, mysqlEnum, mysqlTable, text, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { id, money, timestamps, uuid } from '../../db/columns.js';
import { buildings } from '../buildings/building.model.js';
import { organizations } from '../organizations/organization.model.js';

export const roomTypes = ['SHOP', 'OFFICE', 'RESTAURANT', 'KIOSK', 'STUDIO', 'HALL', 'STORAGE', 'OTHER'] as const;
export const roomStatuses = ['VACANT', 'OCCUPIED', 'RESERVED', 'MAINTENANCE'] as const;

/** A numbered rentable space inside a building (shop, office, kiosk, ...). */
export const rooms = mysqlTable(
  'rooms',
  {
    id: id(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    buildingId: uuid()
      .notNull()
      .references(() => buildings.id, { onDelete: 'cascade' }),
    roomNumber: varchar({ length: 20 }).notNull(),
    floor: int().notNull().default(0),
    type: mysqlEnum(roomTypes).notNull().default('SHOP'),
    areaSqm: decimal({ precision: 10, scale: 2, mode: 'number' }),
    /** Asking rent per month; each lease records its own agreed rent. */
    monthlyRent: money().notNull().default(0),
    status: mysqlEnum(roomStatuses).notNull().default('VACANT'),
    description: text(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('rooms_building_number_unique').on(table.buildingId, table.roomNumber),
    index('rooms_organization_status_idx').on(table.organizationId, table.status),
  ],
);

export type Room = typeof rooms.$inferSelect;
export type RoomStatus = (typeof roomStatuses)[number];
export type RoomType = (typeof roomTypes)[number];
