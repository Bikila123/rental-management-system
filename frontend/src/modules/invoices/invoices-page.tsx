"use client";

import { useState } from "react";
import { CalendarPlus, FilePlus2, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { useDisclosure } from "@/components/ui/modal";
import { Card, EmptyState, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { SearchInput } from "@/components/ui/search-input";
import { Pagination, Table, TBody, Td, Th, THead, LinkRow, RowLink } from "@/components/ui/table";
import { cn } from "@/lib/cn";
import { formatDate, formatMoney } from "@/lib/format";
import { usePermissions } from "@/modules/auth/api";
import { useCurrency } from "@/modules/organization/api";
import { useTenantOptions } from "@/modules/tenants/api";
import { useInvoices, type InvoiceFilter } from "./api";
import { GenerateInvoicesModal } from "./generate-invoices";
import { InvoiceFormModal } from "./invoice-form";
import { InvoiceStatusBadge } from "./invoice-status";

const TABS: { value: InvoiceFilter; label: string }[] = [
  { value: "", label: "All" },
  { value: "OUTSTANDING", label: "Unpaid" },
  { value: "OVERDUE", label: "Overdue" },
  { value: "PAID", label: "Paid" },
  { value: "VOID", label: "Void" },
];

export function InvoicesPage({ initialStatus, initialTenantId }: { initialStatus?: InvoiceFilter; initialTenantId?: string }) {
  const currency = useCurrency();
  const { canManageBilling } = usePermissions();
  const tenantOptions = useTenantOptions();
  const [filters, setFilters] = useState({
    status: initialStatus ?? ("" as InvoiceFilter),
    tenantId: initialTenantId ?? "",
    search: "",
    page: 1,
  });
  const { data, isLoading, error, refetch } = useInvoices({ ...filters, pageSize: 25 });
  const generate = useDisclosure();
  const create = useDisclosure();
  const update = (changes: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...changes }));

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Rent and other charges billed to your tenants."
        actions={
          canManageBilling && (
            <>
              <Button variant="secondary" icon={<FilePlus2 className="size-4" />} onClick={() => create.open()}>
                New invoice
              </Button>
              <Button icon={<CalendarPlus className="size-4" />} onClick={() => generate.open()}>
                Generate rent invoices
              </Button>
            </>
          )
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={filters.status === tab.value}
              onClick={() => update({ status: tab.value })}
              className={cn(
                "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition",
                filters.status === tab.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:w-[32rem]">
          <Select value={filters.tenantId} onChange={(event) => update({ tenantId: event.target.value })} options={tenantOptions} placeholder="All tenants" />
          <SearchInput value={filters.search} onChange={(search) => update({ search })} placeholder="Invoice # or tenant" />
        </div>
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
            icon={<Receipt className="size-6" />}
            title="No invoices found"
            description="Generate this month's rent invoices for all active leases in one click."
          />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th>Invoice</Th>
                  <Th>Tenant</Th>
                  <Th>Room</Th>
                  <Th>Issued</Th>
                  <Th>Due</Th>
                  <Th className="text-right">Total</Th>
                  <Th className="text-right">Balance</Th>
                  <Th>Status</Th>
                </tr>
              </THead>
              <TBody>
                {data.data.map((invoice) => (
                  <LinkRow key={invoice.id} href={`/invoices/${invoice.id}`}>
                    <Td className="font-medium text-slate-900">
                      <RowLink href={`/invoices/${invoice.id}`}>{invoice.invoiceNumber}</RowLink>
                    </Td>
                    <Td>{invoice.tenant.businessName}</Td>
                    <Td>{invoice.roomNumber ? `${invoice.roomNumber} · ${invoice.buildingName}` : "—"}</Td>
                    <Td>{formatDate(invoice.issueDate)}</Td>
                    <Td className={invoice.isOverdue ? "font-medium text-rose-700" : undefined}>{formatDate(invoice.dueDate)}</Td>
                    <Td className="text-right tabular-nums">{formatMoney(invoice.total, currency)}</Td>
                    <Td className="text-right tabular-nums">{formatMoney(invoice.status === "VOID" ? 0 : invoice.balance, currency)}</Td>
                    <Td>
                      <InvoiceStatusBadge status={invoice.status} isOverdue={invoice.isOverdue} />
                    </Td>
                  </LinkRow>
                ))}
              </TBody>
            </Table>
            <Pagination meta={data.meta} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} />
          </>
        )}
      </Card>

      <GenerateInvoicesModal open={generate.isOpen} onClose={generate.close} />
      <InvoiceFormModal open={create.isOpen} onClose={create.close} />
    </>
  );
}
