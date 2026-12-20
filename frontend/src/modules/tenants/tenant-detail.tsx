"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FilePlus2, Mail, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useDisclosure } from "@/components/ui/modal";
import { Badge, Card, CardHeader, DescriptionList, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { Table, TBody, Td, Th, THead, LinkRow, RowLink } from "@/components/ui/table";
import { BILLING_CYCLES, LEASE_STATUSES } from "@/lib/constants";
import { floorShort, formatDate, formatMoney } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { usePermissions } from "@/modules/auth/api";
import { InvoiceFormModal } from "@/modules/invoices/invoice-form";
import { InvoiceStatusBadge } from "@/modules/invoices/invoice-status";
import { NewLeaseModal } from "@/modules/leases/lease-forms";
import { useCurrency } from "@/modules/organization/api";
import { CategoryLabel } from "@/modules/rooms/room-status";
import { tenantsApi, useTenant } from "./api";
import { TenantFormModal } from "./tenant-form";

export function TenantDetail({ id }: { id: string }) {
  const router = useRouter();
  const { data: tenant, isLoading, error, refetch } = useTenant(id);
  const currency = useCurrency();
  const { canManageProperty, canManageBilling } = usePermissions();
  const edit = useDisclosure();
  const newLease = useDisclosure();
  const newInvoice = useDisclosure();
  const confirmDelete = useDisclosure();
  const remove = useApiMutation(() => tenantsApi.remove(id), {
    success: "Tenant deleted",
    toastError: true,
    onSuccess: () => router.replace("/tenants"),
  });

  if (isLoading) return <PageLoader />;
  if (error || !tenant) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <>
      <PageHeader
        breadcrumb={
          <Link href="/tenants" className="hover:text-slate-700">
            Tenants
          </Link>
        }
        title={tenant.businessName}
        description={<CategoryLabel category={tenant.businessCategory} />}
        actions={
          <>
            {canManageProperty && (
              <Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => edit.open()}>
                Edit
              </Button>
            )}
            {canManageProperty && tenant.leases.length === 0 && tenant.recentInvoices.length === 0 && (
              <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={() => confirmDelete.open()}>
                Delete
              </Button>
            )}
            {canManageBilling && (
              <Button variant="secondary" icon={<FilePlus2 className="size-4" />} onClick={() => newInvoice.open()}>
                New invoice
              </Button>
            )}
            {canManageProperty && (
              <Button icon={<Plus className="size-4" />} onClick={() => newLease.open()}>
                New lease
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <DescriptionList
            items={[
              { label: "Contact person", value: tenant.contactPerson },
              {
                label: "Phone",
                value: tenant.phone && (
                  <a href={`tel:${tenant.phone}`} className="inline-flex items-center gap-1 hover:text-brand-600">
                    <Phone className="size-3.5" /> {tenant.phone}
                  </a>
                ),
              },
              {
                label: "Email",
                value: tenant.email && (
                  <a href={`mailto:${tenant.email}`} className="inline-flex items-center gap-1 hover:text-brand-600">
                    <Mail className="size-3.5" /> {tenant.email}
                  </a>
                ),
              },
              { label: "Tax ID (TIN)", value: tenant.taxId },
              { label: "Trade license", value: tenant.tradeLicenseNumber },
              { label: "Customer since", value: formatDate(tenant.createdAt) },
            ]}
          />
          {tenant.notes && <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-600">{tenant.notes}</p>}
        </Card>
        <div className="grid gap-4">
          <Card className="p-5">
            <p className="text-sm text-slate-500">Balance due</p>
            <p className={`mt-1 text-2xl font-semibold ${tenant.balance > 0 ? "text-rose-700" : ""}`}>{formatMoney(tenant.balance, currency)}</p>
          </Card>
          <Card className="p-5">
            <p className="text-sm text-slate-500">Total paid to date</p>
            <p className="mt-1 text-2xl font-semibold">{formatMoney(tenant.totalPaid, currency)}</p>
          </Card>
        </div>
      </div>

      <Card className="mt-4">
        <CardHeader title="Leases" description={`${tenant.activeLeases} active`} />
        {tenant.leases.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-500">No leases yet.</p>
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Room</Th>
                <Th>Building</Th>
                <Th>Period</Th>
                <Th>Billing</Th>
                <Th className="text-right">Rent / month</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <TBody>
              {tenant.leases.map((lease) => (
                <LinkRow key={lease.id} href={`/leases/${lease.id}`}>
                  <Td className="font-semibold text-slate-900">
                    <RowLink href={`/leases/${lease.id}`}>{lease.room.roomNumber}</RowLink> <span className="font-normal text-slate-400">· fl. {floorShort(lease.room.floor)}</span>
                  </Td>
                  <Td>{lease.building.name}</Td>
                  <Td>
                    {formatDate(lease.startDate)} – {formatDate(lease.endDate)}
                  </Td>
                  <Td>{BILLING_CYCLES[lease.billingCycleMonths]}</Td>
                  <Td className="text-right tabular-nums">{formatMoney(lease.monthlyRent, currency)}</Td>
                  <Td>
                    <Badge tone={LEASE_STATUSES[lease.status].tone}>{LEASE_STATUSES[lease.status].label}</Badge>
                  </Td>
                </LinkRow>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <Card className="mt-4">
        <CardHeader
          title="Recent invoices"
          action={
            <Link href={`/invoices?tenantId=${tenant.id}`} className="text-xs font-medium text-brand-600">
              All invoices
            </Link>
          }
        />
        {tenant.recentInvoices.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-500">No invoices yet.</p>
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Invoice</Th>
                <Th>Issued</Th>
                <Th>Due</Th>
                <Th className="text-right">Total</Th>
                <Th className="text-right">Balance</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <TBody>
              {tenant.recentInvoices.map((invoice) => (
                <LinkRow key={invoice.id} href={`/invoices/${invoice.id}`}>
                  <Td className="font-medium text-slate-900">
                    <RowLink href={`/invoices/${invoice.id}`}>{invoice.invoiceNumber}</RowLink>
                  </Td>
                  <Td>{formatDate(invoice.issueDate)}</Td>
                  <Td>{formatDate(invoice.dueDate)}</Td>
                  <Td className="text-right tabular-nums">{formatMoney(invoice.total, currency)}</Td>
                  <Td className="text-right tabular-nums">{formatMoney(invoice.balance, currency)}</Td>
                  <Td>
                    <InvoiceStatusBadge status={invoice.status} isOverdue={invoice.isOverdue} />
                  </Td>
                </LinkRow>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <TenantFormModal open={edit.isOpen} onClose={edit.close} tenant={tenant} />
      <NewLeaseModal open={newLease.isOpen} onClose={newLease.close} tenantId={tenant.id} />
      <InvoiceFormModal open={newInvoice.isOpen} onClose={newInvoice.close} tenantId={tenant.id} />
      <ConfirmDialog
        open={confirmDelete.isOpen}
        onClose={confirmDelete.close}
        title="Delete tenant?"
        message={`${tenant.businessName} will be removed permanently.`}
        confirmLabel="Delete tenant"
        danger
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
    </>
  );
}
