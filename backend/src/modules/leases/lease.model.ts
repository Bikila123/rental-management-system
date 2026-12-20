import { date, index, integer, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { id, money, timestamps } from '../../db/columns.js';
import { organizations } from '../organizations/organization.model.js';
import { rooms } from '../rooms/room.model.js';
import { tenants } from '../tenants/tenant.model.js';

export const leaseStatusEnum = pgEnum('lease_status', ['ACTIVE', 'TERMINATED', 'EXPIRED']);

/** A rental agreement between the organization and a business tenant for one room. */
export const leases = pgTable(
  'leases',
  {
    id: id(),
    organizationId: uuid()
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    roomId: uuid()
      .notNull()
      .references(() => rooms.id),
    tenantId: uuid()
      .notNull()
      .references(() => tenants.id),
    startDate: date({ mode: 'string' }).notNull(),
    endDate: date({ mode: 'string' }).notNull(),
    monthlyRent: money().notNull(),
    /** Monthly service / common-area charge billed together with rent. */
    serviceCharge: money().notNull().default(0),
    securityDeposit: money().notNull().default(0),
    /** Billing cycle length: 1 (monthly), 3 (quarterly), 6 (semi-annual) or 12 (annual). */
    billingCycleMonths: integer().notNull().default(1),
    /** Days after the start of each billing period before an invoice is due. */
    paymentDueDays: integer().notNull().default(5),
    status: leaseStatusEnum().notNull().default('ACTIVE'),
    terminatedOn: date({ mode: 'string' }),
    terminationReason: text(),
    notes: text(),
    ...timestamps,
  },
  (table) => [
    index().on(table.organizationId, table.status),
    index().on(table.roomId, table.status),
    index().on(table.tenantId),
  ],
);

export type Lease = typeof leases.$inferSelect;
export type LeaseStatus = (typeof leaseStatusEnum.enumValues)[number];
