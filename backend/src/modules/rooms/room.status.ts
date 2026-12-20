import { and, inArray, sql } from 'drizzle-orm';
import type { Executor } from '../../db/client.js';
import { today } from '../../core/dates.js';
import { leases } from '../leases/lease.model.js';
import { rooms } from './room.model.js';

/**
 * Recomputes room statuses from their leases:
 *  - an active lease covering today        -> OCCUPIED
 *  - an active lease starting in the future -> RESERVED
 *  - otherwise keeps MAINTENANCE, else       -> VACANT
 * Only rows whose status actually changes are written.
 */
export async function syncRoomStatuses(executor: Executor, scope: { roomIds?: string[] } = {}) {
  if (scope.roomIds && scope.roomIds.length === 0) return;
  const date = today();
  const activeLease = sql`select 1 from ${leases} where ${leases.roomId} = ${rooms.id} and ${leases.status} = 'ACTIVE'`;
  const nextStatus = sql`(case
    when exists (${activeLease} and ${leases.startDate} <= ${date} and ${leases.endDate} >= ${date}) then 'OCCUPIED'
    when exists (${activeLease} and ${leases.startDate} > ${date}) then 'RESERVED'
    when ${rooms.status} = 'MAINTENANCE' then 'MAINTENANCE'
    else 'VACANT'
  end)::room_status`;

  await executor
    .update(rooms)
    .set({ status: nextStatus })
    .where(and(scope.roomIds ? inArray(rooms.id, scope.roomIds) : undefined, sql`${rooms.status} <> ${nextStatus}`));
}
