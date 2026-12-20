import { and, asc, count, desc, eq, like, inArray, or, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { roundMoney, today } from '../../core/dates.js';
import { ConflictError, NotFoundError } from '../../core/errors.js';
import { containsPattern, pageWindow, paginated } from '../../core/pagination.js';
import { buildings } from '../buildings/building.model.js';
import { invoices } from '../invoices/invoice.model.js';
import { leases } from '../leases/lease.model.js';
import { payments } from '../payments/payment.model.js';
import { rooms } from '../rooms/room.model.js';
import { tenants, type Tenant } from './tenant.model.js';
import type { CreateTenantInput, ListTenantsQuery, UpdateTenantInput } from './tenant.validation.js';

const hasActiveLease = sql`exists (select 1 from ${leases} where ${leases.tenantId} = ${tenants.id} and ${leases.status} = 'ACTIVE')`;

/** Active lease count, leased room numbers and outstanding balance per tenant. */
async function summariesFor(tenantIds: string[]) {
  const summaries = new Map(tenantIds.map((id) => [id, { activeLeases: 0, rooms: [] as string[], balance: 0 }]));
  if (tenantIds.length === 0) return summaries;

  const [activeRooms, balances] = await Promise.all([
    db
      .select({ tenantId: leases.tenantId, roomNumber: rooms.roomNumber })
      .from(leases)
      .innerJoin(rooms, eq(rooms.id, leases.roomId))
      .where(and(inArray(leases.tenantId, tenantIds), eq(leases.status, 'ACTIVE')))
      .orderBy(asc(rooms.floor), asc(rooms.roomNumber)),
    db
      .select({
        tenantId: invoices.tenantId,
        balance: sql<number>`coalesce(sum(${invoices.total} - ${invoices.amountPaid}), 0)`.mapWith(Number),
      })
      .from(invoices)
      .where(and(inArray(invoices.tenantId, tenantIds), inArray(invoices.status, ['ISSUED', 'PARTIALLY_PAID'])))
      .groupBy(invoices.tenantId),
  ]);
  for (const row of activeRooms) {
    const summary = summaries.get(row.tenantId)!;
    summary.activeLeases += 1;
    summary.rooms.push(row.roomNumber);
  }
  for (const row of balances) summaries.get(row.tenantId)!.balance = roundMoney(row.balance);
  return summaries;
}

export async function listTenants(organizationId: string, query: ListTenantsQuery) {
  const filters = [eq(tenants.organizationId, organizationId)];
  if (query.category) filters.push(eq(tenants.businessCategory, query.category));
  if (query.status === 'active') filters.push(hasActiveLease);
  if (query.status === 'inactive') filters.push(sql`not ${hasActiveLease}`);
  if (query.search) {
    const pattern = containsPattern(query.search);
    filters.push(
      or(
        like(tenants.businessName, pattern),
        like(tenants.contactPerson, pattern),
        like(tenants.phone, pattern),
        like(tenants.email, pattern),
        like(tenants.taxId, pattern),
      )!,
    );
  }
  const where = and(...filters);
  const { limit, offset } = pageWindow(query.page, query.pageSize);
  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(tenants)
      .where(where)
      .orderBy(asc(tenants.businessName))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(tenants).where(where),
  ]);
  const summaries = await summariesFor(rows.map((tenant) => tenant.id));
  return paginated(
    rows.map((tenant) => ({ ...tenant, ...summaries.get(tenant.id)! })),
    query.page,
    query.pageSize,
    total,
  );
}

export async function findTenant(organizationId: string, id: string): Promise<Tenant> {
  const [tenant] = await db
    .select()
    .from(tenants)
    .where(and(eq(tenants.id, id), eq(tenants.organizationId, organizationId)));
  if (!tenant) throw new NotFoundError('Tenant');
  return tenant;
}

export async function getTenant(organizationId: string, id: string) {
  const tenant = await findTenant(organizationId, id);
  const [summaries, tenantLeases, recentInvoices, [{ totalPaid }]] = await Promise.all([
    summariesFor([id]),
    db
      .select({
        id: leases.id,
        startDate: leases.startDate,
        endDate: leases.endDate,
        monthlyRent: leases.monthlyRent,
        serviceCharge: leases.serviceCharge,
        billingCycleMonths: leases.billingCycleMonths,
        status: leases.status,
        room: { id: rooms.id, roomNumber: rooms.roomNumber, floor: rooms.floor },
        building: { id: buildings.id, name: buildings.name },
      })
      .from(leases)
      .innerJoin(rooms, eq(rooms.id, leases.roomId))
      .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
      .where(eq(leases.tenantId, id))
      .orderBy(desc(leases.startDate)),
    db
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        issueDate: invoices.issueDate,
        dueDate: invoices.dueDate,
        total: invoices.total,
        amountPaid: invoices.amountPaid,
        status: invoices.status,
      })
      .from(invoices)
      .where(eq(invoices.tenantId, id))
      .orderBy(desc(invoices.issueDate), desc(invoices.invoiceNumber))
      .limit(10),
    db
      .select({ totalPaid: sql<number>`coalesce(sum(${payments.amount}), 0)`.mapWith(Number) })
      .from(payments)
      .where(eq(payments.tenantId, id)),
  ]);

  const date = today();
  return {
    ...tenant,
    ...summaries.get(id)!,
    totalPaid,
    leases: tenantLeases,
    recentInvoices: recentInvoices.map((invoice) => ({
      ...invoice,
      balance: Math.round((invoice.total - invoice.amountPaid) * 100) / 100,
      isOverdue: (invoice.status === 'ISSUED' || invoice.status === 'PARTIALLY_PAID') && invoice.dueDate < date,
    })),
  };
}

export async function createTenant(organizationId: string, input: CreateTenantInput) {
  const [{ id }] = await db
    .insert(tenants)
    .values({ ...input, organizationId })
    .$returningId();
  return findTenant(organizationId, id);
}

export async function updateTenant(organizationId: string, id: string, input: UpdateTenantInput) {
  await findTenant(organizationId, id);
  await db.update(tenants).set(input).where(eq(tenants.id, id));
  return findTenant(organizationId, id);
}

export async function deleteTenant(organizationId: string, id: string) {
  await findTenant(organizationId, id);
  const [[{ leaseCount }], [{ invoiceCount }]] = await Promise.all([
    db.select({ leaseCount: count() }).from(leases).where(eq(leases.tenantId, id)),
    db.select({ invoiceCount: count() }).from(invoices).where(eq(invoices.tenantId, id)),
  ]);
  if (leaseCount > 0 || invoiceCount > 0) {
    throw new ConflictError('This tenant has leases or invoices and cannot be deleted');
  }
  await db.delete(tenants).where(eq(tenants.id, id));
}
