"use client";

import Link from "next/link";
import { CalendarX2, FilePlus2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDisclosure } from "@/components/ui/modal";
import { Badge, Card, CardHeader, DescriptionList, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { Table, TBody, Td, Th, THead, LinkRow, RowLink } from "@/components/ui/table";
import { BILLING_CYCLES, LEASE_STATUSES, ROOM_TYPES } from "@/lib/constants";
import { daysUntil, floorLabel, formatDate, formatMoney } from "@/lib/format";
import { usePermissions } from "@/modules/auth/api";
import { useInvoices } from "@/modules/invoices/api";
import { InvoiceFormModal } from "@/modules/invoices/invoice-form";
import { InvoiceStatusBadge } from "@/modules/invoices/invoice-status";
import { useCurrency } from "@/modules/organization/api";
import { CategoryLabel } from "@/modules/rooms/room-status";
import { useLease } from "./api";
import { EditLeaseModal, TerminateLeaseModal } from "./lease-forms";

export function LeaseDetail({ id }: { id: string }) {
  const { data: lease, isLoading, error, refetch } = useLease(id);
  const invoices = useInvoices({ leaseId: id, pageSize: 50 });
  const currency = useCurrency();
  const { canManageProperty, canManageBilling } = usePermissions();
  const edit = useDisclosure();
  const terminate = useDisclosure();
  const newInvoice = useDisclosure();

  if (isLoading) return <PageLoader />;
  if (error || !lease) return <ErrorState error={error} onRetry={() => refetch()} />;
  const active = lease.status === "ACTIVE";
  const remaining = daysUntil(lease.endDate);

  return (
    <>
      <PageHeader
        breadcrumb={
          <Link href="/leases" className="hover:text-slate-700">
            Leases
          </Link>
        }
        title={
          <span className="flex items-center gap-3">
            {lease.tenant.businessName} · Room {lease.room.roomNumber}
            <Badge tone={LEASE_STATUSES[lease.status].tone}>{LEASE_STATUSES[lease.status].label}</Badge>
          </span>
        }
        description={`${formatDate(lease.startDate)} – ${formatDate(lease.endDate)}${active && remaining >= 0 ? ` · ${remaining} days remaining` : ""}`}
        actions={
          <>
            {canManageBilling && (
              <Button variant="secondary" icon={<FilePlus2 className="size-4" />} onClick={() => newInvoice.open()}>
                Extra charge
              </Button>
            )}
            {canManageProperty && active && (
              <>
                <Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => edit.open()}>
                  Edit / extend
                </Button>
                <Button variant="danger" icon={<CalendarX2 className="size-4" />} onClick={() => terminate.open()}>
                  Terminate
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Lease terms" />
          <div className="p-5">
            <DescriptionList
              items={[
                {
                  label: "Tenant",
                  value: (
                    <Link href={`/tenants/${lease.tenant.id}`} className="font-medium hover:text-brand-600">
                      {lease.tenant.businessName}
                    </Link>
                  ),
                },
                { label: "Business type", value: <CategoryLabel category={lease.tenant.businessCategory} /> },
                {
                  label: "Room",
                  value: (
                    <Link href={`/rooms/${lease.room.id}`} className="font-medium hover:text-brand-600">
                      {lease.room.roomNumber} · {ROOM_TYPES[lease.room.type]}
                    </Link>
                  ),
                },
                {
                  label: "Building",
                  value: (
                    <Link href={`/buildings/${lease.building.id}`} className="hover:text-brand-600">
                      {lease.building.name} · {floorLabel(lease.room.floor)}
                    </Link>
                  ),
                },
                { label: "Monthly rent", value: formatMoney(lease.monthlyRent, currency) },
                { label: "Service charge", value: `${formatMoney(lease.serviceCharge, currency)} / month` },
                { label: "Security deposit", value: formatMoney(lease.securityDeposit, currency) },
                { label: "Billing", value: `${BILLING_CYCLES[lease.billingCycleMonths]}, due ${lease.paymentDueDays} days after each period starts` },
                { label: "Contact", value: [lease.tenant.contactPerson, lease.tenant.phone].filter(Boolean).join(" · ") || "—" },
                ...(lease.terminatedOn
                  ? [{ label: "Terminated", value: `${formatDate(lease.terminatedOn)}${lease.terminationReason ? ` — ${lease.terminationReason}` : ""}` }]
                  : []),
              ]}
            />
            {lease.notes && <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-600">{lease.notes}</p>}
          </div>
        </Card>
        <Card>
          <CardHeader title="Billing summary" />
          <dl className="space-y-3 p-5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Invoices</dt>
              <dd className="font-medium">{lease.billing.invoiceCount}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Total invoiced</dt>
              <dd className="font-medium tabular-nums">{formatMoney(lease.billing.totalInvoiced, currency)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Total paid</dt>
              <dd className="font-medium tabular-nums">{formatMoney(lease.billing.totalPaid, currency)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-3">
              <dt className="font-medium">Outstanding</dt>
              <dd className={`font-semibold tabular-nums ${lease.billing.outstanding > 0 ? "text-rose-700" : ""}`}>
                {formatMoney(lease.billing.outstanding, currency)}
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader title="Invoices for this lease" />
        {!invoices.data?.data.length ? (
          <p className="px-5 py-6 text-sm text-slate-500">
            No invoices yet. Use <Link href="/invoices" className="text-brand-600">Generate rent invoices</Link> on the invoices page.
          </p>
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Invoice</Th>
                <Th>Period</Th>
                <Th>Due</Th>
                <Th className="text-right">Total</Th>
                <Th className="text-right">Balance</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <TBody>
              {invoices.data.data.map((invoice) => (
                <LinkRow key={invoice.id} href={`/invoices/${invoice.id}`}>
                  <Td className="font-medium text-slate-900">
                    <RowLink href={`/invoices/${invoice.id}`}>{invoice.invoiceNumber}</RowLink>
                  </Td>
                  <Td>{invoice.periodStart ? `${formatDate(invoice.periodStart)} – ${formatDate(invoice.periodEnd)}` : "One-off charge"}</Td>
                  <Td>{formatDate(invoice.dueDate)}</Td>
                  <Td className="text-right tabular-nums">{formatMoney(invoice.total, currency)}</Td>
                  <Td className="text-right tabular-nums">{formatMoney(invoice.status === "VOID" ? 0 : invoice.balance, currency)}</Td>
                  <Td>
                    <InvoiceStatusBadge status={invoice.status} isOverdue={invoice.isOverdue} />
                  </Td>
                </LinkRow>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <EditLeaseModal open={edit.isOpen} onClose={edit.close} lease={lease} />
      <TerminateLeaseModal open={terminate.isOpen} onClose={terminate.close} lease={lease} />
      <InvoiceFormModal open={newInvoice.isOpen} onClose={newInvoice.close} tenantId={lease.tenant.id} leaseId={lease.id} />
    </>
  );
}
