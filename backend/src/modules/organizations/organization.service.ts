import { count, eq } from 'drizzle-orm';
import { db, type Executor } from '../../db/client.js';
import { NotFoundError, PlanLimitError } from '../../core/errors.js';
import { buildings } from '../buildings/building.model.js';
import { rooms } from '../rooms/room.model.js';
import { users } from '../users/user.model.js';
import { organizations, type Organization, type SubscriptionPlan } from './organization.model.js';
import { PLANS } from './organization.plans.js';
import type { UpdateOrganizationInput } from './organization.validation.js';

export function toPublicOrganization(organization: Organization) {
  const { nextInvoiceNumber: _next, ...rest } = organization;
  return { ...rest, planDetails: PLANS[organization.plan] };
}

export async function getOrganizationRecord(organizationId: string, executor: Executor = db) {
  const [organization] = await executor.select().from(organizations).where(eq(organizations.id, organizationId));
  if (!organization) throw new NotFoundError('Organization');
  return organization;
}

export async function getOrganization(organizationId: string) {
  return toPublicOrganization(await getOrganizationRecord(organizationId));
}

export async function updateOrganization(organizationId: string, input: UpdateOrganizationInput) {
  const [organization] = await db
    .update(organizations)
    .set(input)
    .where(eq(organizations.id, organizationId))
    .returning();
  if (!organization) throw new NotFoundError('Organization');
  return toPublicOrganization(organization);
}

async function countOf(executor: Executor, resource: 'buildings' | 'rooms' | 'users', organizationId: string) {
  const table = { buildings, rooms, users }[resource];
  const [row] = await executor.select({ value: count() }).from(table).where(eq(table.organizationId, organizationId));
  return row?.value ?? 0;
}

export async function getUsage(organizationId: string) {
  const organization = await getOrganizationRecord(organizationId);
  const plan = PLANS[organization.plan];
  const [buildingCount, roomCount, userCount] = await Promise.all([
    countOf(db, 'buildings', organizationId),
    countOf(db, 'rooms', organizationId),
    countOf(db, 'users', organizationId),
  ]);
  return {
    plan: organization.plan,
    planDetails: plan,
    usage: {
      buildings: { used: buildingCount, limit: plan.maxBuildings },
      rooms: { used: roomCount, limit: plan.maxRooms },
      users: { used: userCount, limit: plan.maxUsers },
    },
    availablePlans: PLANS,
  };
}

const LIMIT_KEY = { buildings: 'maxBuildings', rooms: 'maxRooms', users: 'maxUsers' } as const;

/** Throws when adding `adding` more records would exceed the organization's plan. */
export async function assertWithinPlanLimit(
  organizationId: string,
  resource: 'buildings' | 'rooms' | 'users',
  adding = 1,
  executor: Executor = db,
) {
  const organization = await getOrganizationRecord(organizationId, executor);
  const plan = PLANS[organization.plan];
  const limit = plan[LIMIT_KEY[resource]];
  if (limit === null) return;
  const used = await countOf(executor, resource, organizationId);
  if (used + adding > limit) {
    throw new PlanLimitError(
      `Your ${plan.name} plan allows up to ${limit} ${resource}. Upgrade your plan to add more.`,
    );
  }
}

/**
 * Switches the subscription plan. Payment collection is intentionally left to a
 * billing provider integration (e.g. Stripe webhooks would call this).
 */
export async function changePlan(organizationId: string, plan: SubscriptionPlan) {
  const target = PLANS[plan];
  const [buildingCount, roomCount, userCount] = await Promise.all([
    countOf(db, 'buildings', organizationId),
    countOf(db, 'rooms', organizationId),
    countOf(db, 'users', organizationId),
  ]);
  const exceeded = [
    target.maxBuildings !== null && buildingCount > target.maxBuildings ? 'buildings' : null,
    target.maxRooms !== null && roomCount > target.maxRooms ? 'rooms' : null,
    target.maxUsers !== null && userCount > target.maxUsers ? 'users' : null,
  ].filter(Boolean);
  if (exceeded.length > 0) {
    throw new PlanLimitError(`Current usage of ${exceeded.join(', ')} exceeds the ${target.name} plan limits.`);
  }
  return updateOrganizationPlan(organizationId, plan);
}

async function updateOrganizationPlan(organizationId: string, plan: SubscriptionPlan) {
  const [organization] = await db
    .update(organizations)
    .set({ plan })
    .where(eq(organizations.id, organizationId))
    .returning();
  return toPublicOrganization(organization);
}
