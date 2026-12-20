"use client";

import Link from "next/link";
import { useState } from "react";
import { Wallet } from "lucide-react";
import { Input, Select } from "@/components/ui/form";
import { Card, EmptyState, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { SearchInput } from "@/components/ui/search-input";
import { Pagination, Table, TBody, Td, Th, THead } from "@/components/ui/table";
import { options, PAYMENT_METHODS, type PaymentMethod } from "@/lib/constants";
import { formatDate, formatMoney } from "@/lib/format";
import { useCurrency } from "@/modules/organization/api";
import { usePayments } from "./api";

export function PaymentsPage() {
  const currency = useCurrency();
  const [filters, setFilters] = useState({ search: "", method: "" as PaymentMethod | "", from: "", to: "", page: 1 });
  const { data, isLoading, error, refetch } = usePayments({ ...filters, pageSize: 25 });
  const update = (changes: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...changes }));

  return (
    <>
      <PageHeader
        title="Payments"
        description="Every payment received from tenants. Record new payments from an invoice."
        actions={
          data && (
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-right shadow-sm">
              <p className="text-xs text-slate-500">Total for this filter</p>
              <p className="text-lg font-semibold">{formatMoney(data.meta.totalAmount, currency)}</p>
            </div>
          )
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput value={filters.search} onChange={(search) => update({ search })} placeholder="Tenant, invoice # or reference" />
        <Select value={filters.method} onChange={(event) => update({ method: event.target.value as PaymentMethod })} options={options(PAYMENT_METHODS)} placeholder="Any method" />
        <Input type="date" value={filters.from} onChange={(event) => update({ from: event.target.value })} aria-label="From date" />
        <Input type="date" value={filters.to} onChange={(event) => update({ to: event.target.value })} aria-label="To date" />
      </div>

      <Card>
        {isLoading ? (
          <PageLoader />
        ) : error ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => refetch()} />
          </div>
        ) : !data?.data.length ? (
          <EmptyState icon={<Wallet className="size-6" />} title="No payments found" description="Payments you record on invoices appear here." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th>Date</Th>
                  <Th>Tenant</Th>
                  <Th>Invoice</Th>
                  <Th>Method</Th>
                  <Th>Reference</Th>
                  <Th>Received by</Th>
                  <Th className="text-right">Amount</Th>
                </tr>
              </THead>
              <TBody>
                {data.data.map((payment) => (
                  <tr key={payment.id}>
                    <Td>{formatDate(payment.paidOn)}</Td>
                    <Td>
                      <Link href={`/tenants/${payment.tenant.id}`} className="font-medium text-slate-900 hover:text-brand-600">
                        {payment.tenant.businessName}
                      </Link>
                    </Td>
                    <Td>
                      <Link href={`/invoices/${payment.invoice.id}`} className="hover:text-brand-600">
                        {payment.invoice.invoiceNumber}
                      </Link>
                    </Td>
                    <Td>{PAYMENT_METHODS[payment.method]}</Td>
                    <Td className="text-slate-500">{payment.reference ?? "—"}</Td>
                    <Td className="text-slate-500">{payment.receivedBy ?? "—"}</Td>
                    <Td className="text-right font-medium tabular-nums">{formatMoney(payment.amount, currency)}</Td>
                  </tr>
                ))}
              </TBody>
            </Table>
            <Pagination meta={data.meta} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} />
          </>
        )}
      </Card>
    </>
  );
}
