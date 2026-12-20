import { date, index, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { id, money, timestamps } from '../../db/columns.js';
import { invoices } from '../invoices/invoice.model.js';
import { organizations } from '../organizations/organization.model.js';
import { tenants } from '../tenants/tenant.model.js';
import { users } from '../users/user.model.js';

export const paymentMethodEnum = pgEnum('payment_method', [
  'CASH',
  'BANK_TRANSFER',
  'MOBILE_MONEY',
  'CHEQUE',
  'CARD',
  'OTHER',
]);

export const payments = pgTable(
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
    method: paymentMethodEnum().notNull().default('CASH'),
    reference: text(),
    notes: text(),
    receivedById: uuid().references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [index().on(table.organizationId, table.paidOn), index().on(table.invoiceId)],
);

export type Payment = typeof payments.$inferSelect;
export type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];
