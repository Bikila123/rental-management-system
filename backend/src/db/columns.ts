import { numeric, timestamp, uuid } from 'drizzle-orm/pg-core';

/** Primary key shared by every table. */
export const id = () => uuid().primaryKey().defaultRandom();

/** Money stored as NUMERIC(14,2) and exposed to TypeScript as a number. */
export const money = () => numeric({ precision: 14, scale: 2, mode: 'number' });

export const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};
