import { index, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { id, timestamps } from '../../db/columns.js';
import { organizations } from '../organizations/organization.model.js';

export const businessCategoryEnum = pgEnum('business_category', [
  'RETAIL_STORE',
  'CAFE',
  'RESTAURANT',
  'BARBERSHOP',
  'BEAUTY_SALON',
  'GYM',
  'DECOR',
  'CLOTHING',
  'ELECTRONICS',
  'PHARMACY',
  'CLINIC',
  'SUPERMARKET',
  'BANK',
  'OFFICE',
  'OTHER',
]);

/** A business that rents one or more rooms (store, cafe, barbershop, gym, ...). */
export const tenants = pgTable(
  'tenants',
  {
    id: id(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    businessName: text().notNull(),
    businessCategory: businessCategoryEnum().notNull().default('OTHER'),
    contactPerson: text(),
    phone: text(),
    email: text(),
    taxId: text(),
    tradeLicenseNumber: text(),
    notes: text(),
    ...timestamps,
  },
  (table) => [index().on(table.organizationId, table.businessCategory)],
);

export type Tenant = typeof tenants.$inferSelect;
export type BusinessCategory = (typeof businessCategoryEnum.enumValues)[number];
