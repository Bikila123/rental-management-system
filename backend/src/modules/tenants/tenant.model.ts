import { index, mysqlEnum, mysqlTable, text, varchar } from 'drizzle-orm/mysql-core';
import { id, timestamps, uuid } from '../../db/columns.js';
import { organizations } from '../organizations/organization.model.js';

export const businessCategories = [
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
] as const;

/** A business that rents one or more rooms (store, cafe, barbershop, gym, ...). */
export const tenants = mysqlTable(
  'tenants',
  {
    id: id(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    businessName: varchar({ length: 160 }).notNull(),
    businessCategory: mysqlEnum(businessCategories).notNull().default('OTHER'),
    contactPerson: varchar({ length: 120 }),
    phone: varchar({ length: 40 }),
    email: varchar({ length: 254 }),
    taxId: varchar({ length: 60 }),
    tradeLicenseNumber: varchar({ length: 60 }),
    notes: text(),
    ...timestamps,
  },
  (table) => [index('tenants_organization_category_idx').on(table.organizationId, table.businessCategory)],
);

export type Tenant = typeof tenants.$inferSelect;
export type BusinessCategory = (typeof businessCategories)[number];
