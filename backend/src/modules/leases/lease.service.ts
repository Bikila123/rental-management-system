import { and, asc, count, desc, eq, gte, like, lte, ne, or, sql } from 'drizzle-orm';
import { db, type Executor } from '../../db/client.js';
import { addDays, maxDate, minDate, today } from '../../core/dates.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/errors.js';
import { containsPattern, pageWindow, paginated } from '../../core/pagination.js';
import { buildings } from '../buildings/building.model.js';
import { invoices } from '../invoices/invoice.model.js';
import { rooms } from '../rooms/room.model.js';
import { syncRoomStatuses } from '../rooms/room.status.js';
import { tenants } from '../tenants/tenant.model.js';
import { leases, type Lease } from './lease.model.js';
import type { CreateLeaseInput, ListLeasesQuery, TerminateLeaseInput, UpdateLeaseInput } from './lease.validation.js';

const leaseColumns = {
  id: leases.id,
  startDate: leases.startDate,
  endDate: leases.endDate,
  monthlyRent: leases.monthlyRent,
  serviceCharge: leases.serviceCharge,
  securityDeposit: leases.securityDeposit,
  billingCycleMonths: leases.billingCycleMonths,
  paymentDueDays: leases.paymentDueDays,
  status: leases.status,
  terminatedOn: leases.terminatedOn,
  terminationReason: leases.terminationReason,
  notes: leases.notes,
  createdAt: leases.createdAt,
  updatedAt: leases.updatedAt,
  room: { id: rooms.id, roomNumber: rooms.roomNumber, floor: rooms.floor, type: rooms.type },
  building: { id: buildings.id, name: buildings.name },
  tenant: {
    id: tenants.id,
    businessName: tenants.businessName,
    businessCategory: tenants.businessCategory,
    contactPerson: tenants.contactPerson,
    phone: tenants.phone,
  },
};

function joinedLeases() {
  return db
    .select(leaseColumns)
    .from(leases)
    .innerJoin(rooms, eq(rooms.id, leases.roomId))
    .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
    .innerJoin(tenants, eq(tenants.id, leases.tenantId));
}

export async function listLeases(organizationId: string, query: ListLeasesQuery) {
  const filters = [eq(leases.organizationId, organizationId)];
  if (query.status) filters.push(eq(leases.status, query.status));
  if (query.tenantId) filters.push(eq(leases.tenantId, query.tenantId));
  if (query.roomId) filters.push(eq(leases.roomId, query.roomId));
  if (query.buildingId) filters.push(eq(rooms.buildingId, query.buildingId));
  if (query.expiringWithinDays) {
    const date = today();
    filters.push(
      eq(leases.status, 'ACTIVE'),
      gte(leases.endDate, date),
      lte(leases.endDate, addDays(date, query.expiringWithinDays)),
    );
  }
  if (query.search) {
    const pattern = containsPattern(query.search);
    filters.push(or(like(tenants.businessName, pattern), like(rooms.roomNumber, pattern))!);
  }
  const where = and(...filters);
  const { limit, offset } = pageWindow(query.page, query.pageSize);
  const order = query.expiringWithinDays ? [asc(leases.endDate)] : [desc(leases.startDate), desc(leases.createdAt)];

  const [rows, [{ total }]] = await Promise.all([
    joinedLeases()
      .where(where)
      .orderBy(...order)
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(leases)
      .innerJoin(rooms, eq(rooms.id, leases.roomId))
      .innerJoin(tenants, eq(tenants.id, leases.tenantId))
      .where(where),
  ]);
  return paginated(rows, query.page, query.pageSize, total);
}

export async function getLease(organizationId: string, id: string) {
  const [lease] = await joinedLeases().where(and(eq(leases.id, id), eq(leases.organizationId, organizationId)));
  if (!lease) throw new NotFoundError('Lease');
  const [billing] = await db
    .select({
      invoiceCount: count(),
      totalInvoiced: sql<number>`coalesce(sum(case when ${invoices.status} <> 'VOID' then ${invoices.total} end), 0)`.mapWith(
        Number,
      ),
      totalPaid: sql<number>`coalesce(sum(${invoices.amountPaid}), 0)`.mapWith(Number),
      outstanding: sql<number>`coalesce(sum(case when ${invoices.status} in ('ISSUED', 'PARTIALLY_PAID')
        then ${invoices.total} - ${invoices.amountPaid} end), 0)`.mapWith(Number),
    })
    .from(invoices)
    .where(eq(invoices.leaseId, id));
  return { ...lease, billing };
}

async function findLease(organizationId: string, id: string, executor: Executor = db): Promise<Lease> {
  const [lease] = await executor
    .select()
    .from(leases)
    .where(and(eq(leases.id, id), eq(leases.organizationId, organizationId)));
  if (!lease) throw new NotFoundError('Lease');
  return lease;
}

async function assertNoOverlap(
  executor: Executor,
  roomId: string,
  startDate: string,
  endDate: string,
  excludeLeaseId?: string,
) {
  const [overlap] = await executor
    .select({ id: leases.id, startDate: leases.startDate, endDate: leases.endDate, businessName: tenants.businessName })
    .from(leases)
    .innerJoin(tenants, eq(tenants.id, leases.tenantId))
    .where(
      and(
        eq(leases.roomId, roomId),
        eq(leases.status, 'ACTIVE'),
        lte(leases.startDate, endDate),
        gte(leases.endDate, startDate),
        excludeLeaseId ? ne(leases.id, excludeLeaseId) : undefined,
      ),
    )
    .limit(1);
  if (overlap) {
    throw new ConflictError(
      `The room is already leased to ${overlap.businessName} from ${overlap.startDate} to ${overlap.endDate}`,
    );
  }
}

export async function createLease(organizationId: string, input: CreateLeaseInput) {
  const leaseId = await db.transaction(async (tx) => {
    // Lock the room row so concurrent requests cannot double-book it.
    const [room] = await tx
      .select()
      .from(rooms)
      .where(and(eq(rooms.id, input.roomId), eq(rooms.organizationId, organizationId)))
      .for('update');
    if (!room) throw new NotFoundError('Room');
    if (room.status === 'MAINTENANCE') throw new ConflictError('The room is under maintenance and cannot be leased');

    const [tenant] = await tx
      .select({ id: tenants.id })
      .from(tenants)
      .where(and(eq(tenants.id, input.tenantId), eq(tenants.organizationId, organizationId)));
    if (!tenant) throw new NotFoundError('Tenant');

    await assertNoOverlap(tx, room.id, input.startDate, input.endDate);

    const [lease] = await tx
      .insert(leases)
      .values({ ...input, organizationId, monthlyRent: input.monthlyRent ?? room.monthlyRent })
      .$returningId();
    await syncRoomStatuses(tx, { roomIds: [room.id] });
    return lease.id;
  });
  return getLease(organizationId, leaseId);
}

export async function updateLease(organizationId: string, id: string, input: UpdateLeaseInput) {
  await db.transaction(async (tx) => {
    const lease = await findLease(organizationId, id, tx);
    if (lease.status !== 'ACTIVE') throw new ConflictError('Only active leases can be changed');
    if (input.endDate && input.endDate !== lease.endDate) {
      if (input.endDate <= lease.startDate) throw new BadRequestError('End date must be after start date');
      await tx.select({ id: rooms.id }).from(rooms).where(eq(rooms.id, lease.roomId)).for('update');
      await assertNoOverlap(tx, lease.roomId, lease.startDate, input.endDate, lease.id);
    }
    await tx.update(leases).set(input).where(eq(leases.id, id));
    await syncRoomStatuses(tx, { roomIds: [lease.roomId] });
  });
  return getLease(organizationId, id);
}

/** Ends a lease early (or cancels an upcoming one) and frees the room. */
export async function terminateLease(organizationId: string, id: string, input: TerminateLeaseInput) {
  const terminationDate = input.terminationDate ?? today();
  if (terminationDate > today()) {
    throw new BadRequestError('Termination date cannot be in the future; shorten the end date instead');
  }
  await db.transaction(async (tx) => {
    const lease = await findLease(organizationId, id, tx);
    if (lease.status !== 'ACTIVE') throw new ConflictError('Only active leases can be terminated');
    await tx
      .update(leases)
      .set({
        status: 'TERMINATED',
        terminatedOn: terminationDate,
        terminationReason: input.reason ?? null,
        endDate: minDate(lease.endDate, maxDate(terminationDate, lease.startDate)),
      })
      .where(eq(leases.id, id));
    await syncRoomStatuses(tx, { roomIds: [lease.roomId] });
  });
  return getLease(organizationId, id);
}

/** Marks leases past their end date as expired and refreshes every room status. */
export async function processLeaseLifecycle() {
  await db.transaction(async (tx) => {
    await tx
      .update(leases)
      .set({ status: 'EXPIRED' })
      .where(and(eq(leases.status, 'ACTIVE'), sql`${leases.endDate} < ${today()}`));
    await syncRoomStatuses(tx);
  });
}
