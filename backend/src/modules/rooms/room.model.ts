import { index, integer, numeric, pgEnum, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { id, money, timestamps } from '../../db/columns.js';
import { buildings } from '../buildings/building.model.js';
import { organizations } from '../organizations/organization.model.js';

export const roomTypeEnum = pgEnum('room_type', [
  'SHOP',
  'OFFICE',
  'RESTAURANT',
  'KIOSK',
  'STUDIO',
  'HALL',
  'STORAGE',
  'OTHER',
]);

export const roomStatusEnum = pgEnum('room_status', ['VACANT', 'OCCUPIED', 'RESERVED', 'MAINTENANCE']);

/** A numbered rentable space inside a building (shop, office, kiosk, ...). */
export const rooms = pgTable(
  'rooms',
  {
    id: id(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    buildingId: uuid()
      .notNull()
      .references(() => buildings.id, { onDelete: 'cascade' }),
    roomNumber: text().notNull(),
    floor: integer().notNull().default(0),
    type: roomTypeEnum().notNull().default('SHOP'),
    areaSqm: numeric({ precision: 10, scale: 2, mode: 'number' }),
    /** Asking rent per month; each lease records its own agreed rent. */
    monthlyRent: money().notNull().default(0),
    status: roomStatusEnum().notNull().default('VACANT'),
    description: text(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex().on(table.buildingId, table.roomNumber),
    index().on(table.organizationId, table.status),
  ],
);

export type Room = typeof rooms.$inferSelect;
export type RoomStatus = (typeof roomStatusEnum.enumValues)[number];
export type RoomType = (typeof roomTypeEnum.enumValues)[number];
