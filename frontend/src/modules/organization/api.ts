"use client";

import { useQuery } from "@tanstack/react-query";
import { useClientQuery } from "@/lib/client-query";
import { api, data } from "@/lib/api-client";

export type Plan = "STARTER" | "PROFESSIONAL" | "ENTERPRISE";

export interface PlanDetails {
  name: string;
  priceMonthlyUsd: number;
  maxBuildings: number | null;
  maxRooms: number | null;
  maxUsers: number | null;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  plan: Plan;
  planDetails: PlanDetails;
  currency: string;
  taxRate: number;
  invoicePrefix: string;
  email: string | null;
  phone: string | null;
  address: string | null;
}

export interface Usage {
  plan: Plan;
  planDetails: PlanDetails;
  usage: Record<"buildings" | "rooms" | "users", { used: number; limit: number | null }>;
  availablePlans: Record<Plan, PlanDetails>;
}

export type OrganizationInput = Partial<
  Pick<Organization, "name" | "currency" | "taxRate" | "invoicePrefix" | "email" | "phone" | "address">
>;

export const organizationApi = {
  get: () => data(api.get<{ data: Organization }>("/organization")),
  update: (input: OrganizationInput) => data(api.patch<{ data: Organization }>("/organization", input)),
  usage: () => data(api.get<{ data: Usage }>("/organization/usage")),
  changePlan: (plan: Plan) => data(api.put<{ data: Organization }>("/organization/plan", { plan })),
};

export function useOrganization() {
  return useClientQuery({ queryKey: ["organization"], queryFn: organizationApi.get });
}

export function useUsage() {
  return useQuery({ queryKey: ["organization", "usage"], queryFn: organizationApi.usage });
}

/** The organization's currency code, for formatting money. */
export function useCurrency(): string {
  return useOrganization().data?.currency ?? "USD";
}
