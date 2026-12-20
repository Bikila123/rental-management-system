"use client";

import Link from "next/link";
import { useState } from "react";
import { Building2, MapPin, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDisclosure } from "@/components/ui/modal";
import { Card, EmptyState, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { SearchInput } from "@/components/ui/search-input";
import { ROOM_STATUSES } from "@/lib/constants";
import { formatMoney, formatNumber } from "@/lib/format";
import { usePermissions } from "@/modules/auth/api";
import { SegmentedBar } from "@/modules/dashboard/charts";
import { useCurrency } from "@/modules/organization/api";
import { useBuildings } from "./api";
import { BuildingFormModal } from "./building-form";

export function BuildingsPage() {
  const [search, setSearch] = useState("");
  const { data, isLoading, error, refetch } = useBuildings({ search, pageSize: 100 });
  const createModal = useDisclosure();
  const { canManageProperty } = usePermissions();
  const currency = useCurrency();

  return (
    <>
      <PageHeader
        title="Buildings"
        description="Your business-center buildings and how their rooms are used."
        actions={
          canManageProperty && (
            <Button icon={<Plus className="size-4" />} onClick={() => createModal.open()}>
              New building
            </Button>
          )
        }
      />
      <SearchInput value={search} onChange={setSearch} placeholder="Search buildings" className="mb-5 max-w-sm" />

      {isLoading ? (
        <PageLoader />
      ) : error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : !data?.data.length ? (
        <Card>
          <EmptyState
            icon={<Building2 className="size-6" />}
            title={search ? "No buildings match your search" : "No buildings yet"}
            description="Add a building, then create its numbered rooms floor by floor."
            action={
              canManageProperty && !search && (
                <Button icon={<Plus className="size-4" />} onClick={() => createModal.open()}>
                  New building
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.data.map((building) => (
            <Link key={building.id} href={`/buildings/${building.id}`}>
              <Card className="h-full p-5 transition hover:border-brand-200 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold text-slate-900">{building.name}</h2>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-slate-500">
                      <MapPin className="size-3.5 shrink-0" aria-hidden />
                      {[building.address, building.city].filter(Boolean).join(", ") || "No address"}
                    </p>
                  </div>
                  {building.code && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">{building.code}</span>
                  )}
                </div>
                <div className="mt-5 flex items-end justify-between">
                  <div>
                    <p className="text-3xl font-semibold tracking-tight">{formatNumber(building.stats.occupancyRate, 1)}%</p>
                    <p className="text-xs text-slate-500">occupied</p>
                  </div>
                  <p className="text-right text-sm text-slate-500">
                    {building.stats.totalRooms} rooms · {building.floorsCount + building.basementFloors} floors
                  </p>
                </div>
                <div className="mt-3">
                  <SegmentedBar
                    label={building.name}
                    segments={(["OCCUPIED", "RESERVED", "VACANT", "MAINTENANCE"] as const).map((status) => ({
                      label: ROOM_STATUSES[status].label,
                      value: building.stats[status.toLowerCase() as "occupied" | "reserved" | "vacant" | "maintenance"],
                      color: ROOM_STATUSES[status].color,
                    }))}
                  />
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Vacant</dt>
                    <dd className="font-medium">{building.stats.vacant}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Area</dt>
                    <dd className="font-medium">{formatNumber(building.stats.totalAreaSqm)} m²</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Rent roll</dt>
                    <dd className="font-medium">{formatMoney(building.stats.monthlyRentRoll, currency)}</dd>
                  </div>
                </dl>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <BuildingFormModal open={createModal.isOpen} onClose={createModal.close} />
    </>
  );
}
