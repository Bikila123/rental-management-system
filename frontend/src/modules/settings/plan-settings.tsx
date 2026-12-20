"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, ErrorState, PageLoader } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { usePermissions } from "@/modules/auth/api";
import { organizationApi, useUsage, type Plan, type PlanDetails } from "@/modules/organization/api";

const USAGE_LABELS = { buildings: "Buildings", rooms: "Rooms", users: "Team members" } as const;
const PLAN_ORDER: Plan[] = ["STARTER", "PROFESSIONAL", "ENTERPRISE"];

const limitText = (limit: number | null) => (limit === null ? "Unlimited" : formatNumber(limit));

export function PlanSettings() {
  const { data, isLoading, error, refetch } = useUsage();
  const { isOwner } = usePermissions();
  const change = useApiMutation((plan: Plan) => organizationApi.changePlan(plan), {
    success: (organization) => `You're now on the ${organization.planDetails.name} plan`,
    toastError: true,
  });

  if (isLoading) return <PageLoader />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Current usage" description={`You're on the ${data.planDetails.name} plan.`} />
        <div className="grid gap-6 p-5 sm:grid-cols-3">
          {(Object.keys(USAGE_LABELS) as (keyof typeof USAGE_LABELS)[]).map((key) => {
            const { used, limit } = data.usage[key];
            const share = limit ? Math.min(used / limit, 1) : 0;
            return (
              <div key={key}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-slate-700">{USAGE_LABELS[key]}</span>
                  <span className="tabular-nums text-slate-500">
                    {formatNumber(used)} / {limitText(limit)}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn("h-full rounded-full", share >= 1 ? "bg-red-500" : share >= 0.8 ? "bg-amber-500" : "bg-brand-500")}
                    style={{ width: `${limit === null ? 0 : Math.max(share * 100, used > 0 ? 2 : 0)}%` }}
                  />
                </div>
                {limit !== null && share >= 1 && <p className="mt-1 text-xs text-red-600">Limit reached. Upgrade to add more.</p>}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {PLAN_ORDER.map((plan) => (
          <PlanCard
            key={plan}
            details={data.availablePlans[plan]}
            current={plan === data.plan}
            canChange={isOwner}
            loading={change.isPending && change.variables === plan}
            onSelect={() => change.mutate(plan)}
          />
        ))}
      </div>
      {!isOwner && <p className="text-sm text-slate-500">Only the organization owner can change the subscription plan.</p>}
    </div>
  );
}

function PlanCard({
  details,
  current,
  canChange,
  loading,
  onSelect,
}: {
  details: PlanDetails;
  current: boolean;
  canChange: boolean;
  loading: boolean;
  onSelect: () => void;
}) {
  return (
    <Card className={cn("flex flex-col p-5", current && "ring-2 ring-brand-500")}>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-900">{details.name}</h3>
        {current && <Badge tone="blue">Current plan</Badge>}
      </div>
      <p className="mt-3">
        <span className="text-3xl font-semibold tracking-tight">${details.priceMonthlyUsd}</span>
        <span className="text-sm text-slate-500"> / month</span>
      </p>
      <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600">
        {[
          `${limitText(details.maxBuildings)} building${details.maxBuildings === 1 ? "" : "s"}`,
          `${limitText(details.maxRooms)} rooms`,
          `${limitText(details.maxUsers)} team members`,
          "Invoices, payments & maintenance",
        ].map((feature) => (
          <li key={feature} className="flex items-center gap-2">
            <Check className="size-4 text-brand-600" /> {feature}
          </li>
        ))}
      </ul>
      {canChange && !current && (
        <Button className="mt-5" variant="secondary" loading={loading} onClick={onSelect}>
          Switch to {details.name}
        </Button>
      )}
    </Card>
  );
}
