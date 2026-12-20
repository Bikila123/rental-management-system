import { date, decimal, index, mysqlEnum, mysqlTable, text, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { id, money, timestamps, uuid } from '../../db/columns.js';
import { leases } from '../leases/lease.model.js';
import { organizations } from '../organizations/organization.model.js';
import { rooms } from '../rooms/room.model.js';
import { tenants } from '../tenants/tenant.model.js';

export const invoiceStatuses = ['ISSUED', 'PARTIALLY_PAID', 'PAID', 'VOID'] as const;

export const invoices = mysqlTable(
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
    invoiceNumber: varchar({ length: 40 }).notNull(),
    issueDate: date({ mode: 'string' }).notNull(),
    dueDate: date({ mode: 'string' }).notNull(),
    periodStart: date({ mode: 'string' }),
    periodEnd: date({ mode: 'string' }),
    subtotal: money().notNull(),
    taxRate: decimal({ precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    taxAmount: money().notNull().default(0),
    total: money().notNull(),
    amountPaid: money().notNull().default(0),
    status: mysqlEnum(invoiceStatuses).notNull().default('ISSUED'),
    notes: text(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('invoices_organization_number_unique').on(table.organizationId, table.invoiceNumber),
    /** One generated invoice per lease billing period. */
    uniqueIndex('invoices_lease_period_unique').on(table.leaseId, table.periodStart),
    index('invoices_organization_status_due_idx').on(table.organizationId, table.status, table.dueDate),
    index('invoices_tenant_idx').on(table.tenantId),
  ],
);

export const invoiceItems = mysqlTable(
  'invoice_items',
  {
    id: id(),
    invoiceId: uuid()
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    description: varchar({ length: 300 }).notNull(),
    quantity: decimal({ precision: 10, scale: 2, mode: 'number' }).notNull().default(1),
    unitPrice: money().notNull(),
    amount: money().notNull(),
  },
  (table) => [index('invoice_items_invoice_idx').on(table.invoiceId)],
);

export type Invoice = typeof invoices.$inferSelect;
export type InvoiceItem = typeof invoiceItems.$inferSelect;
export type InvoiceStatus = (typeof invoiceStatuses)[number];
