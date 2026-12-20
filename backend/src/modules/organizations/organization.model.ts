import { decimal, int, mysqlEnum, mysqlTable, text, varchar } from 'drizzle-orm/mysql-core';
import { id, timestamps } from '../../db/columns.js';

export const subscriptionPlans = ['STARTER', 'PROFESSIONAL', 'ENTERPRISE'] as const;

/** A SaaS customer account (a property owner or management company). */
export const organizations = mysqlTable('organizations', {
  id: id(),
  name: varchar({ length: 160 }).notNull(),
  slug: varchar({ length: 160 }).notNull().unique(),
  plan: mysqlEnum(subscriptionPlans).notNull().default('STARTER'),
  currency: varchar({ length: 3 }).notNull().default('USD'),
  /** Tax (VAT) percentage applied to invoices, e.g. 15 for 15%. */
  taxRate: decimal({ precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
  invoicePrefix: varchar({ length: 10 }).notNull().default('INV'),
  nextInvoiceNumber: int().notNull().default(1),
  email: varchar({ length: 254 }),
  phone: varchar({ length: 40 }),
  address: text(),
  ...timestamps,
});

export type Organization = typeof organizations.$inferSelect;
export type SubscriptionPlan = (typeof subscriptionPlans)[number];
