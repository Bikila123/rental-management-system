"use client";

import { useQuery } from "@tanstack/react-query";
import { api, data, type Paginated } from "@/lib/api-client";
import type { UserRole } from "@/lib/constants";
import type { User } from "@/modules/auth/api";

export type UserInput = { name: string; email: string; password: string; role: Exclude<UserRole, "OWNER"> };
export type UserUpdate = Partial<{ name: string; role: Exclude<UserRole, "OWNER">; isActive: boolean; password: string }>;

export const usersApi = {
  list: () => api.get<Paginated<User>>("/users", { pageSize: 100 }),
  create: (input: UserInput) => data(api.post<{ data: User }>("/users", input)),
  update: (id: string, input: UserUpdate) => data(api.patch<{ data: User }>(`/users/${id}`, input)),
};

export function useUsers() {
  return useQuery({ queryKey: ["users"], queryFn: usersApi.list });
}
