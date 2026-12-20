import { and, asc, count, eq, gte, like, inArray, lte, max, min, or, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { today } from '../../core/dates.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/errors.js';
import { containsPattern, pageWindow, paginated } from '../../core/pagination.js';
import type { PaginationQuery } from '../../core/validation.js';
import { leases } from '../leases/lease.model.js';
import { assertWithinPlanLimit } from '../organizations/organization.service.js';
import { rooms } from '../rooms/room.model.js';
import { buildings, type Building } from './building.model.js';
import type { CreateBuildingInput, UpdateBuildingInput } from './building.validation.js';

const countWhere = (condition: ReturnType<typeof sql>) => sql<number>`count(case when ${condition} then 1 end)`.mapWith(Number);

async function statsFor(organizationId: string, buildingIds: string[]) {
  if (buildingIds.length === 0) return new Map<string, ReturnType<typeof emptyStats>>();
  const date = today();
  const [roomRows, rentRows] = await Promise.all([
    db
      .select({
        buildingId: rooms.buildingId,
        totalRooms: count(),
        occupied: countWhere(sql`${rooms.status} = 'OCCUPIED'`),
        vacant: countWhere(sql`${rooms.status} = 'VACANT'`),
        reserved: countWhere(sql`${rooms.status} = 'RESERVED'`),
        maintenance: countWhere(sql`${rooms.status} = 'MAINTENANCE'`),
        totalAreaSqm: sql<number>`coalesce(sum(${rooms.areaSqm}), 0)`.mapWith(Number),
      })
      .from(rooms)
      .where(and(eq(rooms.organizationId, organizationId), inArray(rooms.buildingId, buildingIds)))
      .groupBy(rooms.buildingId),
    db
      .select({
        buildingId: rooms.buildingId,
        monthlyRentRoll: sql<number>`coalesce(sum(${leases.monthlyRent} + ${leases.serviceCharge}), 0)`.mapWith(Number),
      })
      .from(leases)
      .innerJoin(rooms, eq(rooms.id, leases.roomId))
      .where(
        and(
          eq(leases.organizationId, organizationId),
          eq(leases.status, 'ACTIVE'),
          lte(leases.startDate, date),
          gte(leases.endDate, date),
          inArray(rooms.buildingId, buildingIds),
        ),
      )
      .groupBy(rooms.buildingId),
  ]);

  const result = new Map(buildingIds.map((id) => [id, emptyStats()]));
  for (const row of roomRows) {
    const { buildingId, ...stats } = row;
    Object.assign(result.get(buildingId)!, stats);
  }
  for (const row of rentRows) result.get(row.buildingId)!.monthlyRentRoll = row.monthlyRentRoll;
  for (const stats of result.values()) {
    stats.occupancyRate = stats.totalRooms === 0 ? 0 : Math.round((stats.occupied / stats.totalRooms) * 1000) / 10;
  }
  return result;
}

function emptyStats() {
  return {
    totalRooms: 0,
    occupied: 0,
    vacant: 0,
    reserved: 0,
    maintenance: 0,
    totalAreaSqm: 0,
    monthlyRentRoll: 0,
    occupancyRate: 0,
  };
}

export async function listBuildings(organizationId: string, query: PaginationQuery) {
  const filters = [eq(buildings.organizationId, organizationId)];
  if (query.search) {
    const pattern = containsPattern(query.search);
    filters.push(or(like(buildings.name, pattern), like(buildings.city, pattern), like(buildings.code, pattern))!);
  }
  const where = and(...filters);
  const { limit, offset } = pageWindow(query.page, query.pageSize);
  const [rows, [{ total }]] = await Promise.all([
    db.select().from(buildings).where(where).orderBy(asc(buildings.name)).limit(limit).offset(offset),
    db.select({ total: count() }).from(buildings).where(where),
  ]);
  const stats = await statsFor(
    organizationId,
    rows.map((row) => row.id),
  );
  return paginated(
    rows.map((row) => ({ ...row, stats: stats.get(row.id)! })),
    query.page,
    query.pageSize,
    total,
  );
}

export async function findBuilding(organizationId: string, id: string): Promise<Building> {
  const [building] = await db
    .select()
    .from(buildings)
    .where(and(eq(buildings.id, id), eq(buildings.organizationId, organizationId)));
  if (!building) throw new NotFoundError('Building');
  return building;
}

export async function getBuilding(organizationId: string, id: string) {
  const building = await findBuilding(organizationId, id);
  const stats = await statsFor(organizationId, [id]);
  return { ...building, stats: stats.get(id)! };
}

export async function createBuilding(organizationId: string, input: CreateBuildingInput) {
  await assertWithinPlanLimit(organizationId, 'buildings');
  const [{ id }] = await db
    .insert(buildings)
    .values({ ...input, organizationId })
    .$returningId();
  return { ...(await findBuilding(organizationId, id)), stats: emptyStats() };
}

export async function updateBuilding(organizationId: string, id: string, input: UpdateBuildingInput) {
  const current = await findBuilding(organizationId, id);
  const floorsCount = input.floorsCount ?? current.floorsCount;
  const basementFloors = input.basementFloors ?? current.basementFloors;

  const [range] = await db
    .select({ highest: max(rooms.floor), lowest: min(rooms.floor) })
    .from(rooms)
    .where(eq(rooms.buildingId, id));
  if (range?.highest !== null && range?.highest !== undefined && range.highest > floorsCount - 1) {
    throw new BadRequestError(`Rooms exist on floor ${range.highest}; the building needs at least ${range.highest + 1} floors`);
  }
  if (range?.lowest !== null && range?.lowest !== undefined && range.lowest < -basementFloors) {
    throw new BadRequestError(`Rooms exist on basement level ${range.lowest}; keep at least ${-range.lowest} basement floors`);
  }

  await db.update(buildings).set(input).where(eq(buildings.id, id));
  return getBuilding(organizationId, id);
}

export async function deleteBuilding(organizationId: string, id: string) {
  await findBuilding(organizationId, id);
  const [{ leaseCount }] = await db
    .select({ leaseCount: count() })
    .from(leases)
    .innerJoin(rooms, eq(rooms.id, leases.roomId))
    .where(eq(rooms.buildingId, id));
  if (leaseCount > 0) {
    throw new ConflictError('This building has lease history and cannot be deleted');
  }
  await db.delete(buildings).where(eq(buildings.id, id));
}
