import { date, index, mysqlEnum, mysqlTable, text, varchar } from 'drizzle-orm/mysql-core';
import { id, money, timestamps, uuid } from '../../db/columns.js';
import { invoices } from '../invoices/invoice.model.js';
import { organizations } from '../organizations/organization.model.js';
import { tenants } from '../tenants/tenant.model.js';
import { users } from '../users/user.model.js';

export const paymentMethods = ['CASH', 'BANK_TRANSFER', 'MOBILE_MONEY', 'CHEQUE', 'CARD', 'OTHER'] as const;

export const payments = mysqlTable(
  'payments',
  {
    id: id(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    invoiceId: uuid()
      .notNull()
      .references(() => invoices.id),
    tenantId: uuid()
      .notNull()
      .references(() => tenants.id),
    amount: money().notNull(),
    paidOn: date({ mode: 'string' }).notNull(),
    method: mysqlEnum(paymentMethods).notNull().default('CASH'),
    reference: varchar({ length: 120 }),
    notes: text(),
    receivedById: uuid().references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    index('payments_organization_paid_on_idx').on(table.organizationId, table.paidOn),
    index('payments_invoice_idx').on(table.invoiceId),
  ],
);

export type Payment = typeof payments.$inferSelect;
export type PaymentMethod = (typeof paymentMethods)[number];
