"use client";

import { useState } from "react";
import { FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { useDisclosure } from "@/components/ui/modal";
import { Badge, Card, EmptyState, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { SearchInput } from "@/components/ui/search-input";
import { Pagination, Table, TBody, Td, Th, THead, LinkRow, RowLink } from "@/components/ui/table";
import { BILLING_CYCLES, LEASE_STATUSES, options, type LeaseStatus } from "@/lib/constants";
import { daysUntil, formatDate, formatMoney } from "@/lib/format";
import { usePermissions } from "@/modules/auth/api";
import { useBuildingOptions } from "@/modules/buildings/api";
import { useCurrency } from "@/modules/organization/api";
import { CategoryLabel } from "@/modules/rooms/room-status";
import { useLeases } from "./api";
import { NewLeaseModal } from "./lease-forms";

export function LeasesPage() {
  const currency = useCurrency();
  const { canManageProperty } = usePermissions();
  const buildingOptions = useBuildingOptions();
  const [filters, setFilters] = useState({
    search: "",
    status: "ACTIVE" as LeaseStatus | "",
    buildingId: "",
    expiringWithinDays: "",
    page: 1,
  });
  const { data, isLoading, error, refetch } = useLeases({
    ...filters,
    expiringWithinDays: filters.expiringWithinDays ? Number(filters.expiringWithinDays) : undefined,
    pageSize: 25,
  });
  const create = useDisclosure();
  const update = (changes: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...changes }));

  return (
    <>
      <PageHeader
        title="Leases"
        description="Rental agreements between your buildings and their business tenants."
        actions={
          canManageProperty && (
            <Button icon={<Plus className="size-4" />} onClick={() => create.open()}>
              New lease
            </Button>
          )
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput value={filters.search} onChange={(search) => update({ search })} placeholder="Tenant or room number" />
        <Select value={filters.status} onChange={(event) => update({ status: event.target.value as LeaseStatus })} options={options(LEASE_STATUSES)} placeholder="Any status" />
        <Select value={filters.buildingId} onChange={(event) => update({ buildingId: event.target.value })} options={buildingOptions} placeholder="All buildings" />
        <Select
          value={filters.expiringWithinDays}
          onChange={(event) => update({ expiringWithinDays: event.target.value })}
          options={[
            { value: "30", label: "Expiring within 30 days" },
            { value: "60", label: "Expiring within 60 days" },
            { value: "90", label: "Expiring within 90 days" },
          ]}
          placeholder="Any end date"
        />
      </div>

      <Card>
        {isLoading ? (
          <PageLoader />
        ) : error ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => refetch()} />
          </div>
        ) : !data?.data.length ? (
          <EmptyState icon={<FileText className="size-6" />} title="No leases found" description="Lease a vacant room to a business tenant to get started." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th>Tenant</Th>
                  <Th>Room</Th>
                  <Th>Term</Th>
                  <Th>Billing</Th>
                  <Th className="text-right">Rent / month</Th>
                  <Th>Status</Th>
                </tr>
              </THead>
              <TBody>
                {data.data.map((lease) => {
                  const remaining = daysUntil(lease.endDate);
                  return (
                    <LinkRow key={lease.id} href={`/leases/${lease.id}`}>
                      <Td>
                        <p className="font-medium text-slate-900">
                          <RowLink href={`/leases/${lease.id}`}>{lease.tenant.businessName}</RowLink>
                        </p>
                        <p className="text-xs text-slate-500">
                          <CategoryLabel category={lease.tenant.businessCategory} />
                        </p>
                      </Td>
                      <Td>
                        <p className="font-medium text-slate-900">{lease.room.roomNumber}</p>
                        <p className="text-xs text-slate-500">{lease.building.name}</p>
                      </Td>
                      <Td>
                        {formatDate(lease.startDate)} – {formatDate(lease.endDate)}
                        {lease.status === "ACTIVE" && remaining >= 0 && remaining <= 60 && (
                          <p className="text-xs font-medium text-amber-700">Ends in {remaining} days</p>
                        )}
                      </Td>
                      <Td>{BILLING_CYCLES[lease.billingCycleMonths]}</Td>
                      <Td className="text-right tabular-nums">{formatMoney(lease.monthlyRent, currency)}</Td>
                      <Td>
                        <Badge tone={LEASE_STATUSES[lease.status].tone}>{LEASE_STATUSES[lease.status].label}</Badge>
                        {lease.status === "ACTIVE" && lease.startDate > new Date().toISOString().slice(0, 10) && (
                          <Badge tone="amber" className="ml-1">
                            Upcoming
                          </Badge>
                        )}
                      </Td>
                    </LinkRow>
                  );
                })}
              </TBody>
            </Table>
            <Pagination meta={data.meta} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} />
          </>
        )}
      </Card>
      <NewLeaseModal open={create.isOpen} onClose={create.close} />
    </>
  );
}
