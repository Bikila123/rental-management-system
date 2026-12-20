import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { randomBytes, randomUUID } from 'node:crypto';
import { db } from '../../db/client.js';
import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from '../../core/errors.js';
import { organizations } from '../organizations/organization.model.js';
import { toPublicOrganization } from '../organizations/organization.service.js';
import { users, type User } from '../users/user.model.js';
import { signAccessToken } from './auth.tokens.js';
import type { LoginInput, RegisterInput } from './auth.validation.js';

const BCRYPT_ROUNDS = 10;
/** Compared against when the email is unknown so response timing does not reveal which emails exist. */
const DUMMY_HASH = bcrypt.hashSync('timing-safe-placeholder', BCRYPT_ROUNDS);

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function toPublicUser(user: User) {
  const { passwordHash: _passwordHash, ...rest } = user;
  return rest;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'org'
  );
}

async function session(user: User) {
  const [organization] = await db.select().from(organizations).where(eq(organizations.id, user.organizationId));
  if (!organization) throw new NotFoundError('Organization');
  const token = signAccessToken({ sub: user.id, org: user.organizationId, role: user.role });
  return { token, user: toPublicUser(user), organization: toPublicOrganization(organization) };
}

/** Creates a new SaaS account: an organization plus its owner user. */
export async function register(input: RegisterInput) {
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email));
  if (existing) throw new ConflictError('An account with this email already exists');

  const passwordHash = await hashPassword(input.password);
  const user = await db.transaction(async (tx) => {
    const baseSlug = slugify(input.organizationName);
    const [slugTaken] = await tx
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.slug, baseSlug));
    const slug = slugTaken ? `${baseSlug}-${randomBytes(3).toString('hex')}` : baseSlug;

    const organizationId = randomUUID();
    const ownerId = randomUUID();
    await tx
      .insert(organizations)
      .values({ id: organizationId, name: input.organizationName, slug, currency: input.currency, email: input.email });
    await tx.insert(users).values({
      id: ownerId,
      organizationId,
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'OWNER',
    });
    const [owner] = await tx.select().from(users).where(eq(users.id, ownerId));
    return owner;
  });

  return session(user);
}

export async function login(input: LoginInput) {
  const [user] = await db.select().from(users).where(eq(users.email, input.email));
  const valid = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) throw new UnauthorizedError('Invalid email or password');
  if (!user.isActive) throw new UnauthorizedError('Your account has been deactivated');

  const lastLoginAt = new Date();
  await db.update(users).set({ lastLoginAt }).where(eq(users.id, user.id));
  return session({ ...user, lastLoginAt });
}

export async function getCurrentUser(userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw new NotFoundError('User');
  const { token: _token, ...rest } = await session(user);
  return rest;
}

export async function updateProfile(userId: string, name: string) {
  await db.update(users).set({ name }).where(eq(users.id, userId));
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw new NotFoundError('User');
  return toPublicUser(user);
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) throw new NotFoundError('User');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new BadRequestError('Current password is incorrect');
  }
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(newPassword) })
    .where(eq(users.id, userId));
}
