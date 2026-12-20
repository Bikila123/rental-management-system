"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, data, type PageMeta } from "@/lib/api-client";
import type { PaymentMethod } from "@/lib/constants";

export interface Payment {
  id: string;
  amount: number;
  paidOn: string;
  method: PaymentMethod;
  reference: string | null;
  notes: string | null;
  createdAt: string;
  invoice: { id: string; invoiceNumber: string };
  tenant: { id: string; businessName: string };
  receivedBy: string | null;
}

export interface PaymentInput {
  invoiceId: string;
  amount: number;
  paidOn: string;
  method: PaymentMethod;
  reference?: string | null;
  notes?: string | null;
}

export interface PaymentQuery {
  search?: string;
  method?: PaymentMethod | "";
  from?: string;
  to?: string;
  tenantId?: string;
  page?: number;
  pageSize?: number;
}

export const paymentsApi = {
  list: (query: PaymentQuery) => api.get<{ data: Payment[]; meta: PageMeta & { totalAmount: number } }>("/payments", { ...query }),
  create: (input: PaymentInput) => data(api.post<{ data: Payment }>("/payments", input)),
  remove: (id: string) => api.delete(`/payments/${id}`),
};

export function usePayments(query: PaymentQuery) {
  return useQuery({ queryKey: ["payments", query], queryFn: () => paymentsApi.list(query), placeholderData: keepPreviousData });
}
