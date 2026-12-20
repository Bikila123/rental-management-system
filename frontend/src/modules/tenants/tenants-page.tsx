"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { useDisclosure } from "@/components/ui/modal";
import { Badge, Card, EmptyState, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { SearchInput } from "@/components/ui/search-input";
import { Pagination, Table, TBody, Td, Th, THead, LinkRow, RowLink } from "@/components/ui/table";
import { BUSINESS_CATEGORIES, options, type BusinessCategory } from "@/lib/constants";
import { formatMoney } from "@/lib/format";
import { usePermissions } from "@/modules/auth/api";
import { useCurrency } from "@/modules/organization/api";
import { CategoryLabel } from "@/modules/rooms/room-status";
import { useTenants } from "./api";
import { TenantFormModal } from "./tenant-form";

export function TenantsPage() {
  const router = useRouter();
  const currency = useCurrency();
  const { canManageProperty } = usePermissions();
  const [filters, setFilters] = useState({
    search: "",
    category: "" as BusinessCategory | "",
    status: "" as "active" | "inactive" | "",
    page: 1,
  });
  const { data, isLoading, error, refetch } = useTenants({ ...filters, pageSize: 25 });
  const create = useDisclosure();
  const update = (changes: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...changes }));

  return (
    <>
      <PageHeader
        title="Tenants"
        description="The businesses renting your rooms: stores, cafes, barbershops, gyms and more."
        actions={
          canManageProperty && (
            <Button icon={<Plus className="size-4" />} onClick={() => create.open()}>
              New tenant
            </Button>
          )
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <SearchInput value={filters.search} onChange={(search) => update({ search })} placeholder="Name, contact, phone or TIN" />
        <Select
          value={filters.category}
          onChange={(event) => update({ category: event.target.value as BusinessCategory })}
          options={options(BUSINESS_CATEGORIES)}
          placeholder="All business types"
        />
        <Select
          value={filters.status}
          onChange={(event) => update({ status: event.target.value as "active" | "inactive" })}
          options={[
            { value: "active", label: "With an active lease" },
            { value: "inactive", label: "No active lease" },
          ]}
          placeholder="All tenants"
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
          <EmptyState
            icon={<Users className="size-6" />}
            title="No tenants found"
            description="Add the businesses that rent rooms in your buildings."
            action={
              canManageProperty && (
                <Button icon={<Plus className="size-4" />} onClick={() => create.open()}>
                  New tenant
                </Button>
              )
            }
          />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th>Business</Th>
                  <Th>Type</Th>
                  <Th>Contact</Th>
                  <Th>Rooms</Th>
                  <Th className="text-right">Balance due</Th>
                </tr>
              </THead>
              <TBody>
                {data.data.map((tenant) => (
                  <LinkRow key={tenant.id} href={`/tenants/${tenant.id}`}>
                    <Td className="font-medium text-slate-900">
                      <RowLink href={`/tenants/${tenant.id}`}>{tenant.businessName}</RowLink>
                    </Td>
                    <Td>
                      <CategoryLabel category={tenant.businessCategory} />
                    </Td>
                    <Td>
                      <p>{tenant.contactPerson ?? "—"}</p>
                      {tenant.phone && <p className="text-xs text-slate-500">{tenant.phone}</p>}
                    </Td>
                    <Td>
                      {tenant.rooms.length ? (
                        <div className="flex flex-wrap gap-1">
                          {tenant.rooms.map((room) => (
                            <Badge key={room} tone="blue">
                              {room}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">No active lease</span>
                      )}
                    </Td>
                    <Td className={`text-right tabular-nums ${tenant.balance > 0 ? "font-medium text-rose-700" : ""}`}>
                      {formatMoney(tenant.balance, currency)}
                    </Td>
                  </LinkRow>
                ))}
              </TBody>
            </Table>
            <Pagination meta={data.meta} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} />
          </>
        )}
      </Card>
      <TenantFormModal
        open={create.isOpen}
        onClose={create.close}
        onSaved={(tenant) => router.push(`/tenants/${tenant.id}`)}
      />
    </>
  );
}

