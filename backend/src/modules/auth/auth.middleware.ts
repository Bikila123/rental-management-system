import type { Request, RequestHandler } from 'express';
import { and, eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { ForbiddenError, UnauthorizedError } from '../../core/errors.js';
import { users, type UserRole } from '../users/user.model.js';
import { AUTH_COOKIE, verifyAccessToken } from './auth.tokens.js';
import type { AuthContext } from './auth.types.js';

function extractToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  const cookie = req.cookies?.[AUTH_COOKIE];
  return typeof cookie === 'string' && cookie.length > 0 ? cookie : undefined;
}

/** Verifies the JWT (Bearer header or httpOnly cookie) and loads the user's current role. */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) throw new UnauthorizedError();

  const payload = verifyAccessToken(token);
  if (!payload) throw new UnauthorizedError('Your session has expired, please sign in again');

  const [user] = await db
    .select({ id: users.id, organizationId: users.organizationId, role: users.role })
    .from(users)
    .where(and(eq(users.id, payload.sub), eq(users.isActive, true)))
    .limit(1);
  if (!user) throw new UnauthorizedError('Your account is no longer active');

  req.auth = { userId: user.id, organizationId: user.organizationId, role: user.role };
  next();
};

/** Restricts a route to the given roles. */
export const authorize =
  (...roles: readonly UserRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) throw new ForbiddenError();
    next();
  };

export function getAuth(req: Request): AuthContext {
  if (!req.auth) throw new UnauthorizedError();
  return req.auth;
}

/** Role groups used by the feature modules. */
export const Roles = {
  admins: ['OWNER', 'ADMIN'],
  propertyManagers: ['OWNER', 'ADMIN', 'MANAGER'],
  billing: ['OWNER', 'ADMIN', 'MANAGER', 'ACCOUNTANT'],
} as const satisfies Record<string, readonly UserRole[]>;
