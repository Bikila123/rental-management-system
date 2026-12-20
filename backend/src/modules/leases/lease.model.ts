import { date, index, int, mysqlEnum, mysqlTable, text } from 'drizzle-orm/mysql-core';
import { id, money, timestamps, uuid } from '../../db/columns.js';
import { organizations } from '../organizations/organization.model.js';
import { rooms } from '../rooms/room.model.js';
import { tenants } from '../tenants/tenant.model.js';

export const leaseStatuses = ['ACTIVE', 'TERMINATED', 'EXPIRED'] as const;

/** A rental agreement between the organization and a business tenant for one room. */
export const leases = mysqlTable(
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
    billingCycleMonths: int().notNull().default(1),
    /** Days after the start of each billing period before an invoice is due. */
    paymentDueDays: int().notNull().default(5),
    status: mysqlEnum(leaseStatuses).notNull().default('ACTIVE'),
    terminatedOn: date({ mode: 'string' }),
    terminationReason: text(),
    notes: text(),
    ...timestamps,
  },
  (table) => [
    index('leases_organization_status_idx').on(table.organizationId, table.status),
    index('leases_room_status_idx').on(table.roomId, table.status),
    index('leases_tenant_idx').on(table.tenantId),
  ],
);

export type Lease = typeof leases.$inferSelect;
export type LeaseStatus = (typeof leaseStatuses)[number];
