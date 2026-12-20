"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, data, type Paginated } from "@/lib/api-client";
import type { BusinessCategory, InvoiceStatus, LeaseStatus } from "@/lib/constants";

export interface Tenant {
  id: string;
  businessName: string;
  businessCategory: BusinessCategory;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  taxId: string | null;
  tradeLicenseNumber: string | null;
  notes: string | null;
  createdAt: string;
  activeLeases: number;
  rooms: string[];
  balance: number;
}

export interface TenantDetail extends Tenant {
  totalPaid: number;
  leases: {
    id: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    serviceCharge: number;
    billingCycleMonths: number;
    status: LeaseStatus;
    room: { id: string; roomNumber: string; floor: number };
    building: { id: string; name: string };
  }[];
  recentInvoices: {
    id: string;
    invoiceNumber: string;
    issueDate: string;
    dueDate: string;
    total: number;
    amountPaid: number;
    balance: number;
    status: InvoiceStatus;
    isOverdue: boolean;
  }[];
}

export type TenantInput = Pick<Tenant, "businessName" | "businessCategory"> &
  Partial<Pick<Tenant, "contactPerson" | "phone" | "email" | "taxId" | "tradeLicenseNumber" | "notes">>;

export interface TenantQuery {
  search?: string;
  category?: BusinessCategory | "";
  status?: "active" | "inactive" | "";
  page?: number;
  pageSize?: number;
}

export const tenantsApi = {
  list: (query: TenantQuery) => api.get<Paginated<Tenant>>("/tenants", { ...query }),
  get: (id: string) => data(api.get<{ data: TenantDetail }>(`/tenants/${id}`)),
  create: (input: TenantInput) => data(api.post<{ data: Tenant }>("/tenants", input)),
  update: (id: string, input: Partial<TenantInput>) => data(api.patch<{ data: Tenant }>(`/tenants/${id}`, input)),
  remove: (id: string) => api.delete(`/tenants/${id}`),
};

export function useTenants(query: TenantQuery) {
  return useQuery({ queryKey: ["tenants", query], queryFn: () => tenantsApi.list(query), placeholderData: keepPreviousData });
}

export function useTenant(id: string) {
  return useQuery({ queryKey: ["tenants", id], queryFn: () => tenantsApi.get(id) });
}

export function useTenantOptions() {
  const query = useTenants({ pageSize: 500 });
  return (query.data?.data ?? []).map((tenant) => ({ value: tenant.id, label: tenant.businessName }));
}
