import type { SubscriptionPlan } from './organization.model.js';

export interface PlanDefinition {
  name: string;
  priceMonthlyUsd: number;
  /** `null` means unlimited. */
  maxBuildings: number | null;
  maxRooms: number | null;
  maxUsers: number | null;
}

export const PLANS: Record<SubscriptionPlan, PlanDefinition> = {
  STARTER: { name: 'Starter', priceMonthlyUsd: 0, maxBuildings: 1, maxRooms: 60, maxUsers: 3 },
  PROFESSIONAL: { name: 'Professional', priceMonthlyUsd: 49, maxBuildings: 5, maxRooms: 500, maxUsers: 15 },
  ENTERPRISE: { name: 'Enterprise', priceMonthlyUsd: 199, maxBuildings: null, maxRooms: null, maxUsers: null },
};
