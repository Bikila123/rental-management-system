"use client";

import { useQuery } from "@tanstack/react-query";
import { api, data } from "@/lib/api-client";
import type { BusinessCategory, PaymentMethod } from "@/lib/constants";

export interface DashboardSummary {
  currency: string;
  asOf: string;
  rooms: { total: number; occupied: number; vacant: number; reserved: number; maintenance: number; occupancyRate: number };
  buildings: number;
  activeLeases: number;
  activeTenants: number;
  monthlyRentRoll: number;
  finance: {
    invoicedThisMonth: number;
    collectedThisMonth: number;
    outstandingAmount: number;
    outstandingCount: number;
    overdueAmount: number;
    overdueCount: number;
  };
  maintenance: { open: number; urgent: number };
  occupancyByBuilding: {
    buildingId: string;
    name: string;
    totalRooms: number;
    occupied: number;
    reserved: number;
    vacant: number;
    maintenance: number;
    occupancyRate: number;
  }[];
  tenantMix: { category: BusinessCategory; tenants: number; rooms: number; monthlyRent: number }[];
  revenueTrend: { month: string; invoiced: number; collected: number }[];
  expiringLeases: {
    id: string;
    endDate: string;
    monthlyRent: number;
    tenantId: string;
    businessName: string;
    roomNumber: string;
    buildingName: string;
  }[];
  overdueInvoices: { id: string; invoiceNumber: string; dueDate: string; balance: number; tenantId: string; businessName: string }[];
  recentPayments: { id: string; amount: number; paidOn: string; method: PaymentMethod; businessName: string; invoiceNumber: string }[];
}

export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => data(api.get<{ data: DashboardSummary }>("/dashboard/summary")),
  });
}
