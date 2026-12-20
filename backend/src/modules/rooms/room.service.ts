import { and, asc, count, desc, eq, gte, like, inArray, or, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { today } from '../../core/dates.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/errors.js';
import { containsPattern, pageWindow, paginated } from '../../core/pagination.js';
import { buildings, type Building } from '../buildings/building.model.js';
import { findBuilding } from '../buildings/building.service.js';
import { leases } from '../leases/lease.model.js';
import { maintenanceRequests } from '../maintenance/maintenance.model.js';
import { assertWithinPlanLimit } from '../organizations/organization.service.js';
import { tenants } from '../tenants/tenant.model.js';
import { rooms, type Room } from './room.model.js';
import type { BulkCreateRoomsInput, CreateRoomInput, ListRoomsQuery, UpdateRoomInput } from './room.validation.js';

const roomColumns = {
  id: rooms.id,
  buildingId: rooms.buildingId,
  buildingName: buildings.name,
  roomNumber: rooms.roomNumber,
  floor: rooms.floor,
  type: rooms.type,
  areaSqm: rooms.areaSqm,
  monthlyRent: rooms.monthlyRent,
  status: rooms.status,
  description: rooms.description,
  createdAt: rooms.createdAt,
  updatedAt: rooms.updatedAt,
};

/** Natural ordering: floor, then numeric-looking room numbers by length before text. */
const naturalOrder = [asc(rooms.floor), asc(sql`char_length(${rooms.roomNumber})`), asc(rooms.roomNumber)];

function assertFloorInBuilding(building: Building, floor: number) {
  if (floor > building.floorsCount - 1 || floor < -building.basementFloors) {
    const lowest = building.basementFloors > 0 ? `B${building.basementFloors}` : 'ground (0)';
    throw new BadRequestError(
      `Floor ${floor} is outside ${building.name} (floors ${lowest} to ${building.floorsCount - 1})`,
    );
  }
}

/** Attaches the current (or next upcoming) lease and its tenant to each room. */
async function withOccupancy<T extends { id: string }>(roomRows: T[]) {
  if (roomRows.length === 0) return [];
  const date = today();
  const activeLeases = await db
    .select({
      id: leases.id,
      roomId: leases.roomId,
      startDate: leases.startDate,
      endDate: leases.endDate,
      monthlyRent: leases.monthlyRent,
      tenantId: tenants.id,
      businessName: tenants.businessName,
      businessCategory: tenants.businessCategory,
    })
    .from(leases)
    .innerJoin(tenants, eq(tenants.id, leases.tenantId))
    .where(
      and(
        inArray(
          leases.roomId,
          roomRows.map((room) => room.id),
        ),
        eq(leases.status, 'ACTIVE'),
        gte(leases.endDate, date),
      ),
    )
    .orderBy(asc(leases.startDate));

  const byRoom = new Map<string, (typeof activeLeases)[number]>();
  for (const lease of activeLeases) {
    const current = byRoom.get(lease.roomId);
    // Prefer the lease covering today over an upcoming one.
    if (!current || (current.startDate > date && lease.startDate <= date)) byRoom.set(lease.roomId, lease);
  }

  return roomRows.map((room) => {
    const lease = byRoom.get(room.id);
    return {
      ...room,
      currentLease: lease
        ? {
            id: lease.id,
            startDate: lease.startDate,
            endDate: lease.endDate,
            monthlyRent: lease.monthlyRent,
            isUpcoming: lease.startDate > date,
            tenant: { id: lease.tenantId, businessName: lease.businessName, businessCategory: lease.businessCategory },
          }
        : null,
    };
  });
}

export async function listRooms(organizationId: string, query: ListRoomsQuery) {
  const filters = [eq(rooms.organizationId, organizationId)];
  if (query.buildingId) filters.push(eq(rooms.buildingId, query.buildingId));
  if (query.status) filters.push(eq(rooms.status, query.status));
  if (query.type) filters.push(eq(rooms.type, query.type));
  if (query.floor !== undefined) filters.push(eq(rooms.floor, query.floor));
  if (query.search) {
    const pattern = containsPattern(query.search);
    filters.push(
      or(
        like(rooms.roomNumber, pattern),
        like(rooms.description, pattern),
        sql`exists (select 1 from ${leases} inner join ${tenants} on ${tenants.id} = ${leases.tenantId}
          where ${leases.roomId} = ${rooms.id} and ${leases.status} = 'ACTIVE' and ${tenants.businessName} like ${pattern})`,
      )!,
    );
  }
  const where = and(...filters);
  const { limit, offset } = pageWindow(query.page, query.pageSize);

  const [rows, [{ total }]] = await Promise.all([
    db
      .select(roomColumns)
      .from(rooms)
      .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
      .where(where)
      .orderBy(asc(buildings.name), ...naturalOrder)
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(rooms).where(where),
  ]);
  return paginated(await withOccupancy(rows), query.page, query.pageSize, total);
}

export async function findRoom(organizationId: string, id: string): Promise<Room> {
  const [room] = await db
    .select()
    .from(rooms)
    .where(and(eq(rooms.id, id), eq(rooms.organizationId, organizationId)));
  if (!room) throw new NotFoundError('Room');
  return room;
}

export async function getRoom(organizationId: string, id: string) {
  const [room] = await db
    .select(roomColumns)
    .from(rooms)
    .innerJoin(buildings, eq(buildings.id, rooms.buildingId))
    .where(and(eq(rooms.id, id), eq(rooms.organizationId, organizationId)));
  if (!room) throw new NotFoundError('Room');

  const [[withLease], leaseHistory, [{ openMaintenance }]] = await Promise.all([
    withOccupancy([room]),
    db
      .select({
        id: leases.id,
        startDate: leases.startDate,
        endDate: leases.endDate,
        monthlyRent: leases.monthlyRent,
        status: leases.status,
        terminatedOn: leases.terminatedOn,
        tenant: { id: tenants.id, businessName: tenants.businessName, businessCategory: tenants.businessCategory },
      })
      .from(leases)
      .innerJoin(tenants, eq(tenants.id, leases.tenantId))
      .where(eq(leases.roomId, id))
      .orderBy(desc(leases.startDate)),
    db
      .select({ openMaintenance: count() })
      .from(maintenanceRequests)
      .where(and(eq(maintenanceRequests.roomId, id), inArray(maintenanceRequests.status, ['OPEN', 'IN_PROGRESS']))),
  ]);
  return { ...withLease, leaseHistory, openMaintenance };
}

export async function createRoom(organizationId: string, input: CreateRoomInput) {
  const building = await findBuilding(organizationId, input.buildingId);
  assertFloorInBuilding(building, input.floor);
  await assertWithinPlanLimit(organizationId, 'rooms');
  const [existing] = await db
    .select({ id: rooms.id })
    .from(rooms)
    .where(and(eq(rooms.buildingId, building.id), eq(rooms.roomNumber, input.roomNumber)));
  if (existing) throw new ConflictError(`Room ${input.roomNumber} already exists in ${building.name}`);

  const [room] = await db
    .insert(rooms)
    .values({ ...input, organizationId })
    .$returningId();
  return getRoom(organizationId, room.id);
}

/** Creates a run of sequentially numbered rooms on one floor, e.g. 201-215. */
export async function bulkCreateRooms(organizationId: string, input: BulkCreateRoomsInput) {
  const building = await findBuilding(organizationId, input.buildingId);
  assertFloorInBuilding(building, input.floor);
  await assertWithinPlanLimit(organizationId, 'rooms', input.count);

  const numbers = Array.from({ length: input.count }, (_, index) => `${input.prefix}${input.startNumber + index}`);
  const taken = await db
    .select({ roomNumber: rooms.roomNumber })
    .from(rooms)
    .where(and(eq(rooms.buildingId, building.id), inArray(rooms.roomNumber, numbers)));
  if (taken.length > 0) {
    throw new ConflictError(`These room numbers already exist: ${taken.map((row) => row.roomNumber).join(', ')}`);
  }

  const created = await db
    .insert(rooms)
    .values(
      numbers.map((roomNumber) => ({
        organizationId,
        buildingId: building.id,
        roomNumber,
        floor: input.floor,
        type: input.type,
        areaSqm: input.areaSqm,
        monthlyRent: input.monthlyRent,
      })),
    )
    .$returningId();
  return db
    .select()
    .from(rooms)
    .where(
      inArray(
        rooms.id,
        created.map((room) => room.id),
      ),
    )
    .orderBy(...naturalOrder);
}

export async function updateRoom(organizationId: string, id: string, input: UpdateRoomInput) {
  const room = await findRoom(organizationId, id);
  const building = await findBuilding(organizationId, room.buildingId);
  if (input.floor !== undefined) assertFloorInBuilding(building, input.floor);

  if (input.roomNumber && input.roomNumber !== room.roomNumber) {
    const [existing] = await db
      .select({ id: rooms.id })
      .from(rooms)
      .where(and(eq(rooms.buildingId, room.buildingId), eq(rooms.roomNumber, input.roomNumber)));
    if (existing) throw new ConflictError(`Room ${input.roomNumber} already exists in ${building.name}`);
  }

  if (input.status && input.status !== room.status) {
    const [{ activeLeases }] = await db
      .select({ activeLeases: count() })
      .from(leases)
      .where(and(eq(leases.roomId, id), eq(leases.status, 'ACTIVE'), gte(leases.endDate, today())));
    if (activeLeases > 0) {
      throw new ConflictError('This room has an active or upcoming lease; its status follows the lease');
    }
  }

  await db.update(rooms).set(input).where(eq(rooms.id, id));
  return getRoom(organizationId, id);
}

export async function deleteRoom(organizationId: string, id: string) {
  await findRoom(organizationId, id);
  const [{ leaseCount }] = await db.select({ leaseCount: count() }).from(leases).where(eq(leases.roomId, id));
  if (leaseCount > 0) throw new ConflictError('This room has lease history and cannot be deleted');
  await db.delete(rooms).where(eq(rooms.id, id));
}
