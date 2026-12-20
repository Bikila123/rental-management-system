import { and, count, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { BadRequestError, NotFoundError } from '../../core/errors.js';
import { containsPattern, pageWindow, paginated } from '../../core/pagination.js';
import { buildings } from '../buildings/building.model.js';
import { findBuilding } from '../buildings/building.service.js';
import { rooms } from '../rooms/room.model.js';
import { tenants } from '../tenants/tenant.model.js';
import { findTenant } from '../tenants/tenant.service.js';
import { maintenanceRequests } from './maintenance.model.js';
import type { CreateMaintenanceInput, ListMaintenanceQuery, UpdateMaintenanceInput } from './maintenance.validation.js';

const columns = {
  id: maintenanceRequests.id,
  title: maintenanceRequests.title,
  description: maintenanceRequests.description,
  category: maintenanceRequests.category,
  priority: maintenanceRequests.priority,
  status: maintenanceRequests.status,
  cost: maintenanceRequests.cost,
  resolvedAt: maintenanceRequests.resolvedAt,
  createdAt: maintenanceRequests.createdAt,
  updatedAt: maintenanceRequests.updatedAt,
  building: { id: buildings.id, name: buildings.name },
  roomId: maintenanceRequests.roomId,
  roomNumber: rooms.roomNumber,
  tenantId: maintenanceRequests.tenantId,
  tenantName: tenants.businessName,
};

const priorityRank = sql`case ${maintenanceRequests.priority}
  when 'URGENT' then 0 when 'HIGH' then 1 when 'MEDIUM' then 2 else 3 end`;

function joined() {
  return db
    .select(columns)
    .from(maintenanceRequests)
    .innerJoin(buildings, eq(buildings.id, maintenanceRequests.buildingId))
    .leftJoin(rooms, eq(rooms.id, maintenanceRequests.roomId))
    .leftJoin(tenants, eq(tenants.id, maintenanceRequests.tenantId));
}

export async function listRequests(organizationId: string, query: ListMaintenanceQuery) {
  const filters = [eq(maintenanceRequests.organizationId, organizationId)];
  if (query.status === 'ACTIVE') filters.push(inArray(maintenanceRequests.status, ['OPEN', 'IN_PROGRESS']));
  else if (query.status) filters.push(eq(maintenanceRequests.status, query.status));
  if (query.priority) filters.push(eq(maintenanceRequests.priority, query.priority));
  if (query.buildingId) filters.push(eq(maintenanceRequests.buildingId, query.buildingId));
  if (query.roomId) filters.push(eq(maintenanceRequests.roomId, query.roomId));
  if (query.search) {
    const pattern = containsPattern(query.search);
    filters.push(or(ilike(maintenanceRequests.title, pattern), ilike(rooms.roomNumber, pattern))!);
  }
  const where = and(...filters);
  const { limit, offset } = pageWindow(query.page, query.pageSize);
  const [rows, [{ total }]] = await Promise.all([
    joined()
      .where(where)
      .orderBy(
        sql`case when ${maintenanceRequests.status} in ('OPEN', 'IN_PROGRESS') then 0 else 1 end`,
        priorityRank,
        desc(maintenanceRequests.createdAt),
      )
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(maintenanceRequests)
      .leftJoin(rooms, eq(rooms.id, maintenanceRequests.roomId))
      .where(where),
  ]);
  return paginated(rows, query.page, query.pageSize, total);
}

async function getRequest(organizationId: string, id: string) {
  const [request] = await joined().where(
    and(eq(maintenanceRequests.id, id), eq(maintenanceRequests.organizationId, organizationId)),
  );
  if (!request) throw new NotFoundError('Maintenance request');
  return request;
}

export async function createRequest(organizationId: string, input: CreateMaintenanceInput) {
  await findBuilding(organizationId, input.buildingId);
  if (input.roomId) {
    const [room] = await db
      .select({ buildingId: rooms.buildingId })
      .from(rooms)
      .where(and(eq(rooms.id, input.roomId), eq(rooms.organizationId, organizationId)));
    if (!room) throw new NotFoundError('Room');
    if (room.buildingId !== input.buildingId) throw new BadRequestError('The room is not in the selected building');
  }
  if (input.tenantId) await findTenant(organizationId, input.tenantId);

  const [request] = await db
    .insert(maintenanceRequests)
    .values({ ...input, organizationId })
    .returning({ id: maintenanceRequests.id });
  return getRequest(organizationId, request.id);
}

export async function updateRequest(organizationId: string, id: string, input: UpdateMaintenanceInput) {
  const current = await getRequest(organizationId, id);
  const resolvedAt =
    input.status === undefined
      ? undefined
      : input.status === 'RESOLVED'
        ? (current.resolvedAt ?? new Date())
        : null;
  await db
    .update(maintenanceRequests)
    .set({ ...input, ...(resolvedAt !== undefined ? { resolvedAt } : {}) })
    .where(eq(maintenanceRequests.id, id));
  return getRequest(organizationId, id);
}

export async function deleteRequest(organizationId: string, id: string) {
  await getRequest(organizationId, id);
  await db.delete(maintenanceRequests).where(eq(maintenanceRequests.id, id));
}
