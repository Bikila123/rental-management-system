"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, data, type Paginated } from "@/lib/api-client";
import type { MaintenanceCategory, MaintenancePriority, MaintenanceStatus } from "@/lib/constants";

export interface MaintenanceRequest {
  id: string;
  title: string;
  description: string | null;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  cost: number | null;
  resolvedAt: string | null;
  createdAt: string;
  building: { id: string; name: string };
  roomId: string | null;
  roomNumber: string | null;
  tenantId: string | null;
  tenantName: string | null;
}

export interface MaintenanceInput {
  buildingId: string;
  roomId?: string | null;
  tenantId?: string | null;
  title: string;
  description?: string | null;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
}

export type MaintenanceUpdate = Partial<
  Pick<MaintenanceRequest, "title" | "description" | "category" | "priority" | "status" | "cost">
>;

export interface MaintenanceQuery {
  status?: MaintenanceStatus | "ACTIVE" | "";
  priority?: MaintenancePriority | "";
  buildingId?: string;
  roomId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export const maintenanceApi = {
  list: (query: MaintenanceQuery) => api.get<Paginated<MaintenanceRequest>>("/maintenance", { ...query }),
  create: (input: MaintenanceInput) => data(api.post<{ data: MaintenanceRequest }>("/maintenance", input)),
  update: (id: string, input: MaintenanceUpdate) => data(api.patch<{ data: MaintenanceRequest }>(`/maintenance/${id}`, input)),
  remove: (id: string) => api.delete(`/maintenance/${id}`),
};

export function useMaintenance(query: MaintenanceQuery) {
  return useQuery({ queryKey: ["maintenance", query], queryFn: () => maintenanceApi.list(query), placeholderData: keepPreviousData });
}
