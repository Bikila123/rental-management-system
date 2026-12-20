import type { UserRole } from '../users/user.model.js';

export interface AuthContext {
  userId: string;
  organizationId: string;
  role: UserRole;
}

export interface TokenPayload {
  sub: string;
  org: string;
  role: UserRole;
}
