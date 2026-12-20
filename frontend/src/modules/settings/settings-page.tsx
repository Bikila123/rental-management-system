"use client";

import Link from "next/link";
import { Building, CreditCard, UserRound, Users } from "lucide-react";
import { PageHeader } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { OrganizationSettings } from "./organization-settings";
import { PlanSettings } from "./plan-settings";
import { ProfileSettings } from "./profile-settings";
import { TeamSettings } from "./team-settings";

const TABS = {
  organization: { label: "Organization", icon: Building, Component: OrganizationSettings },
  team: { label: "Team", icon: Users, Component: TeamSettings },
  plan: { label: "Plan & usage", icon: CreditCard, Component: PlanSettings },
  profile: { label: "My profile", icon: UserRound, Component: ProfileSettings },
} as const;

type SettingsTab = keyof typeof TABS;

const isSettingsTab = (value: unknown): value is SettingsTab => typeof value === "string" && Object.hasOwn(TABS, value);

export function SettingsPage({ tab: requested }: { tab?: string }) {
  const tab = isSettingsTab(requested) ? requested : "organization";
  const { Component } = TABS[tab];
  return (
    <>
      <PageHeader title="Settings" description="Your organization, team, subscription and account." />
      <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200" aria-label="Settings sections">
        {(Object.keys(TABS) as SettingsTab[]).map((key) => {
          const { label, icon: Icon } = TABS[key];
          return (
            <Link
              key={key}
              href={`/settings?tab=${key}`}
              aria-current={key === tab ? "page" : undefined}
              className={cn(
                "-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium",
                key === tab ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800",
              )}
            >
              <Icon className="size-4" /> {label}
            </Link>
          );
        })}
      </nav>
      <Component />
    </>
  );
}
