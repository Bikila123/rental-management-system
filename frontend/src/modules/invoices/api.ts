"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, data, type Paginated } from "@/lib/api-client";
import type { BusinessCategory, InvoiceStatus, PaymentMethod } from "@/lib/constants";

export interface Invoice {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  periodStart: string | null;
  periodEnd: string | null;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  amountPaid: number;
  balance: number;
  isOverdue: boolean;
  status: InvoiceStatus;
  notes: string | null;
  leaseId: string | null;
  tenant: { id: string; businessName: string; businessCategory: BusinessCategory };
  roomNumber: string | null;
  buildingName: string | null;
}

export interface InvoiceDetail extends Invoice {
  tenant: Invoice["tenant"] & { contactPerson: string | null; phone: string | null; email: string | null; taxId: string | null };
  items: { id: string; description: string; quantity: number; unitPrice: number; amount: number }[];
  payments: {
    id: string;
    amount: number;
    paidOn: string;
    method: PaymentMethod;
    reference: string | null;
    notes: string | null;
    receivedBy: string | null;
  }[];
  issuer: { name: string; email: string | null; phone: string | null; address: string | null; currency: string };
}

export type InvoiceFilter = InvoiceStatus | "OVERDUE" | "OUTSTANDING" | "";

export interface InvoiceQuery {
  status?: InvoiceFilter;
  tenantId?: string;
  leaseId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface InvoiceInput {
  tenantId: string;
  leaseId?: string | null;
  issueDate: string;
  dueDate: string;
  applyTax: boolean;
  notes?: string | null;
  items: { description: string; quantity: number; unitPrice: number }[];
}

export interface GenerateResult {
  month: string;
  createdCount: number;
  skippedCount: number;
  totalAmount: number;
  invoices: { id: string; invoiceNumber: string; businessName: string; roomNumber: string; total: number }[];
}

export const invoicesApi = {
  list: (query: InvoiceQuery) => api.get<Paginated<Invoice>>("/invoices", { ...query }),
  get: (id: string) => data(api.get<{ data: InvoiceDetail }>(`/invoices/${id}`)),
  create: (input: InvoiceInput) => data(api.post<{ data: InvoiceDetail }>("/invoices", input)),
  generate: (month: string) => data(api.post<{ data: GenerateResult }>("/invoices/generate", { month })),
  void: (id: string) => data(api.post<{ data: InvoiceDetail }>(`/invoices/${id}/void`)),
};

export function useInvoices(query: InvoiceQuery) {
  return useQuery({ queryKey: ["invoices", query], queryFn: () => invoicesApi.list(query), placeholderData: keepPreviousData });
}

export function useInvoice(id: string) {
  return useQuery({ queryKey: ["invoices", id], queryFn: () => invoicesApi.get(id) });
}
