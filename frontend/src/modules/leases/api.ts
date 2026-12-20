"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, data, type Paginated } from "@/lib/api-client";
import type { BusinessCategory, LeaseStatus, RoomType } from "@/lib/constants";

export interface Lease {
  id: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  serviceCharge: number;
  securityDeposit: number;
  billingCycleMonths: number;
  paymentDueDays: number;
  status: LeaseStatus;
  terminatedOn: string | null;
  terminationReason: string | null;
  notes: string | null;
  createdAt: string;
  room: { id: string; roomNumber: string; floor: number; type: RoomType };
  building: { id: string; name: string };
  tenant: {
    id: string;
    businessName: string;
    businessCategory: BusinessCategory;
    contactPerson: string | null;
    phone: string | null;
  };
}

export interface LeaseDetail extends Lease {
  billing: { invoiceCount: number; totalInvoiced: number; totalPaid: number; outstanding: number };
}

export interface LeaseInput {
  roomId: string;
  tenantId: string;
  startDate: string;
  endDate: string;
  monthlyRent?: number;
  serviceCharge: number;
  securityDeposit: number;
  billingCycleMonths: number;
  paymentDueDays: number;
  notes?: string | null;
}

export type LeaseUpdate = Partial<
  Pick<LeaseInput, "endDate" | "monthlyRent" | "serviceCharge" | "securityDeposit" | "billingCycleMonths" | "paymentDueDays" | "notes">
>;

export interface LeaseQuery {
  status?: LeaseStatus | "";
  tenantId?: string;
  roomId?: string;
  buildingId?: string;
  expiringWithinDays?: number;
  search?: string;
  page?: number;
  pageSize?: number;
}

export const leasesApi = {
  list: (query: LeaseQuery) => api.get<Paginated<Lease>>("/leases", { ...query }),
  get: (id: string) => data(api.get<{ data: LeaseDetail }>(`/leases/${id}`)),
  create: (input: LeaseInput) => data(api.post<{ data: LeaseDetail }>("/leases", input)),
  update: (id: string, input: LeaseUpdate) => data(api.patch<{ data: LeaseDetail }>(`/leases/${id}`, input)),
  terminate: (id: string, input: { terminationDate?: string; reason?: string }) =>
    data(api.post<{ data: LeaseDetail }>(`/leases/${id}/terminate`, input)),
};

export function useLeases(query: LeaseQuery) {
  return useQuery({ queryKey: ["leases", query], queryFn: () => leasesApi.list(query), placeholderData: keepPreviousData });
}

export function useLease(id: string) {
  return useQuery({ queryKey: ["leases", id], queryFn: () => leasesApi.get(id) });
}
