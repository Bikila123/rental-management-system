import { date, index, numeric, pgEnum, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { id, money, timestamps } from '../../db/columns.js';
import { leases } from '../leases/lease.model.js';
import { organizations } from '../organizations/organization.model.js';
import { rooms } from '../rooms/room.model.js';
import { tenants } from '../tenants/tenant.model.js';

export const invoiceStatusEnum = pgEnum('invoice_status', ['ISSUED', 'PARTIALLY_PAID', 'PAID', 'VOID']);

export const invoices = pgTable(
  'invoices',
  {
    id: id(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    tenantId: uuid()
      .notNull()
      .references(() => tenants.id),
    leaseId: uuid().references(() => leases.id, { onDelete: 'set null' }),
    roomId: uuid().references(() => rooms.id, { onDelete: 'set null' }),
    invoiceNumber: text().notNull(),
    issueDate: date({ mode: 'string' }).notNull(),
    dueDate: date({ mode: 'string' }).notNull(),
    periodStart: date({ mode: 'string' }),
    periodEnd: date({ mode: 'string' }),
    subtotal: money().notNull(),
    taxRate: numeric({ precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    taxAmount: money().notNull().default(0),
    total: money().notNull(),
    amountPaid: money().notNull().default(0),
    status: invoiceStatusEnum().notNull().default('ISSUED'),
    notes: text(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex().on(table.organizationId, table.invoiceNumber),
    /** One generated invoice per lease billing period. */
    uniqueIndex().on(table.leaseId, table.periodStart),
    index().on(table.organizationId, table.status, table.dueDate),
    index().on(table.tenantId),
  ],
);

export const invoiceItems = pgTable(
  'invoice_items',
  {
    id: id(),
    invoiceId: uuid()
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    description: text().notNull(),
    quantity: numeric({ precision: 10, scale: 2, mode: 'number' }).notNull().default(1),
    unitPrice: money().notNull(),
    amount: money().notNull(),
  },
  (table) => [index().on(table.invoiceId)],
);

export type Invoice = typeof invoices.$inferSelect;
export type InvoiceItem = typeof invoiceItems.$inferSelect;
export type InvoiceStatus = (typeof invoiceStatusEnum.enumValues)[number];
