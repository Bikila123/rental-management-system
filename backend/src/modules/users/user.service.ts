import { and, asc, count, eq, like, or } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../core/errors.js';
import { containsPattern, pageWindow, paginated } from '../../core/pagination.js';
import type { PaginationQuery } from '../../core/validation.js';
import { hashPassword, toPublicUser } from '../auth/auth.service.js';
import type { AuthContext } from '../auth/auth.types.js';
import { assertWithinPlanLimit } from '../organizations/organization.service.js';
import { users } from './user.model.js';
import type { CreateUserInput, UpdateUserInput } from './user.validation.js';

export async function listUsers(organizationId: string, query: PaginationQuery) {
  const filters = [eq(users.organizationId, organizationId)];
  if (query.search) {
    const pattern = containsPattern(query.search);
    filters.push(or(like(users.name, pattern), like(users.email, pattern))!);
  }
  const where = and(...filters);
  const [rows, [{ total }]] = await Promise.all([
    db
      .select()
      .from(users)
      .where(where)
      .orderBy(asc(users.createdAt))
      .limit(pageWindow(query.page, query.pageSize).limit)
      .offset(pageWindow(query.page, query.pageSize).offset),
    db.select({ total: count() }).from(users).where(where),
  ]);
  return paginated(rows.map(toPublicUser), query.page, query.pageSize, total);
}

async function findUser(organizationId: string, id: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, id), eq(users.organizationId, organizationId)));
  if (!user) throw new NotFoundError('User');
  return user;
}

export async function createUser(auth: AuthContext, input: CreateUserInput) {
  if (input.role === 'ADMIN' && auth.role !== 'OWNER') {
    throw new ForbiddenError('Only the owner can add administrators');
  }
  await assertWithinPlanLimit(auth.organizationId, 'users');
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email));
  if (existing) throw new ConflictError('A user with this email already exists');

  const [{ id }] = await db
    .insert(users)
    .values({
      organizationId: auth.organizationId,
      name: input.name,
      email: input.email,
      role: input.role,
      passwordHash: await hashPassword(input.password),
    })
    .$returningId();
  return toPublicUser(await findUser(auth.organizationId, id));
}

export async function updateUser(auth: AuthContext, id: string, input: UpdateUserInput) {
  const target = await findUser(auth.organizationId, id);
  if (target.role === 'OWNER' && auth.userId !== target.id) {
    throw new ForbiddenError('The owner account can only be changed by the owner');
  }
  if (target.id === auth.userId && (input.role !== undefined || input.isActive === false)) {
    throw new BadRequestError('You cannot change your own role or deactivate yourself');
  }
  if (auth.role !== 'OWNER' && (target.role === 'ADMIN' || input.role === 'ADMIN')) {
    throw new ForbiddenError('Only the owner can manage administrators');
  }

  const { password, ...changes } = input;
  await db
    .update(users)
    .set({ ...changes, ...(password ? { passwordHash: await hashPassword(password) } : {}) })
    .where(eq(users.id, target.id));
  return toPublicUser(await findUser(auth.organizationId, target.id));
}
