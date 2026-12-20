import { integer, numeric, pgEnum, pgTable, text, varchar } from 'drizzle-orm/pg-core';
import { id, timestamps } from '../../db/columns.js';

export const subscriptionPlanEnum = pgEnum('subscription_plan', ['STARTER', 'PROFESSIONAL', 'ENTERPRISE']);

/** A SaaS customer account (a property owner or management company). */
export const organizations = pgTable('organizations', {
  id: id(),
  name: text().notNull(),
  slug: text().notNull().unique(),
  plan: subscriptionPlanEnum().notNull().default('STARTER'),
  currency: varchar({ length: 3 }).notNull().default('USD'),
  /** Tax (VAT) percentage applied to invoices, e.g. 15 for 15%. */
  taxRate: numeric({ precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
  invoicePrefix: varchar({ length: 10 }).notNull().default('INV'),
  nextInvoiceNumber: integer().notNull().default(1),
  email: text(),
  phone: text(),
  address: text(),
  ...timestamps,
});

export type Organization = typeof organizations.$inferSelect;
export type SubscriptionPlan = (typeof subscriptionPlanEnum.enumValues)[number];
