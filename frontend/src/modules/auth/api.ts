"use client";

import { useClientQuery } from "@/lib/client-query";
import { api, data } from "@/lib/api-client";
import type { UserRole } from "@/lib/constants";
import type { Organization } from "@/modules/organization/api";

export interface User {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface Session {
  user: User;
  organization: Organization;
}

export const authApi = {
  login: (input: { email: string; password: string }) => data(api.post<{ data: Session & { token: string } }>("/auth/login", input)),
  register: (input: { organizationName: string; name: string; email: string; password: string; currency: string }) =>
    data(api.post<{ data: Session & { token: string } }>("/auth/register", input)),
  logout: () => api.post<void>("/auth/logout"),
  me: () => data(api.get<{ data: Session }>("/auth/me")),
  updateProfile: (input: { name: string }) => data(api.patch<{ data: User }>("/auth/me", input)),
  changePassword: (input: { currentPassword: string; newPassword: string }) => api.post<void>("/auth/change-password", input),
};

export function useSession() {
  return useClientQuery({ queryKey: ["session"], queryFn: authApi.me, staleTime: 5 * 60_000 });
}

/** Role checks mirroring the API's permissions. */
export function usePermissions() {
  const role = useSession().data?.user.role;
  return {
    role,
    isOwner: role === "OWNER",
    isAdmin: role === "OWNER" || role === "ADMIN",
    canManageProperty: role === "OWNER" || role === "ADMIN" || role === "MANAGER",
    canManageBilling: role !== undefined,
  };
}
