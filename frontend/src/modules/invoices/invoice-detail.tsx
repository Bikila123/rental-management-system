"use client";

import Link from "next/link";
import { Ban, Printer, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useDisclosure } from "@/components/ui/modal";
import { Card, CardHeader, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { Table, TBody, Td, Th, THead } from "@/components/ui/table";
import { PAYMENT_METHODS } from "@/lib/constants";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { usePermissions } from "@/modules/auth/api";
import { paymentsApi } from "@/modules/payments/api";
import { RecordPaymentModal } from "@/modules/payments/payment-form";
import { invoicesApi, useInvoice } from "./api";
import { InvoiceStatusBadge } from "./invoice-status";

export function InvoiceDetail({ id }: { id: string }) {
  const { data: invoice, isLoading, error, refetch } = useInvoice(id);
  const { canManageBilling, isAdmin } = usePermissions();
  const recordPayment = useDisclosure();
  const confirmVoid = useDisclosure();
  const confirmDeletePayment = useDisclosure<string>();
  const voidInvoice = useApiMutation(() => invoicesApi.void(id), { success: "Invoice voided", toastError: true, onSuccess: confirmVoid.close });
  const deletePayment = useApiMutation((paymentId: string) => paymentsApi.remove(paymentId), {
    success: "Payment removed",
    toastError: true,
    onSuccess: confirmDeletePayment.close,
  });

  if (isLoading) return <PageLoader />;
  if (error || !invoice) return <ErrorState error={error} onRetry={() => refetch()} />;
  const currency = invoice.issuer.currency;
  const open = invoice.status === "ISSUED" || invoice.status === "PARTIALLY_PAID";

  return (
    <>
      <div className="no-print">
        <PageHeader
          breadcrumb={
            <Link href="/invoices" className="hover:text-slate-700">
              Invoices
            </Link>
          }
          title={
            <span className="flex items-center gap-3">
              {invoice.invoiceNumber} <InvoiceStatusBadge status={invoice.status} isOverdue={invoice.isOverdue} />
            </span>
          }
          actions={
            <>
              <Button variant="secondary" icon={<Printer className="size-4" />} onClick={() => window.print()}>
                Print
              </Button>
              {canManageBilling && invoice.status !== "VOID" && invoice.amountPaid === 0 && (
                <Button variant="secondary" icon={<Ban className="size-4" />} onClick={() => confirmVoid.open()}>
                  Void
                </Button>
              )}
              {canManageBilling && open && (
                <Button icon={<Wallet className="size-4" />} onClick={() => recordPayment.open()}>
                  Record payment
                </Button>
              )}
            </>
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-8 lg:col-span-2 print:border-0 print:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className="text-lg font-semibold">{invoice.issuer.name}</p>
              <div className="mt-1 text-sm text-slate-500">
                {invoice.issuer.address && <p>{invoice.issuer.address}</p>}
                {invoice.issuer.phone && <p>{invoice.issuer.phone}</p>}
                {invoice.issuer.email && <p>{invoice.issuer.email}</p>}
              </div>
            </div>
            <div className="text-right">
              <p className="text-2xl font-semibold tracking-tight">INVOICE</p>
              <p className="text-sm text-slate-500">{invoice.invoiceNumber}</p>
            </div>
          </div>

          <div className="mt-8 grid gap-6 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Bill to</p>
              <Link href={`/tenants/${invoice.tenant.id}`} className="mt-1 block font-semibold hover:text-brand-600">
                {invoice.tenant.businessName}
              </Link>
              {invoice.tenant.contactPerson && <p className="text-slate-600">{invoice.tenant.contactPerson}</p>}
              {invoice.tenant.phone && <p className="text-slate-600">{invoice.tenant.phone}</p>}
              {invoice.tenant.taxId && <p className="text-slate-600">TIN {invoice.tenant.taxId}</p>}
              {invoice.roomNumber && (
                <p className="mt-1 text-slate-600">
                  Room {invoice.roomNumber} · {invoice.buildingName}
                </p>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-y-1 sm:text-right">
              <dt className="text-slate-500">Issue date</dt>
              <dd>{formatDate(invoice.issueDate)}</dd>
              <dt className="text-slate-500">Due date</dt>
              <dd className={invoice.isOverdue ? "font-medium text-rose-700" : undefined}>{formatDate(invoice.dueDate)}</dd>
              {invoice.periodStart && (
                <>
                  <dt className="text-slate-500">Period</dt>
                  <dd>
                    {formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}
                  </dd>
                </>
              )}
            </dl>
          </div>

          <table className="mt-8 w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 font-medium">Description</th>
                <th className="py-2 text-right font-medium">Qty</th>
                <th className="py-2 text-right font-medium">Unit price</th>
                <th className="py-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {invoice.items.map((item) => (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="py-2.5 pr-4">{item.description}</td>
                  <td className="py-2.5 text-right">{formatNumber(item.quantity, 2)}</td>
                  <td className="py-2.5 text-right">{formatMoney(item.unitPrice, currency)}</td>
                  <td className="py-2.5 text-right">{formatMoney(item.amount, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="ml-auto mt-4 w-full max-w-xs space-y-1.5 text-sm tabular-nums">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd>{formatMoney(invoice.subtotal, currency)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Tax ({formatNumber(invoice.taxRate, 2)}%)</dt>
              <dd>{formatMoney(invoice.taxAmount, currency)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold">
              <dt>Total</dt>
              <dd>{formatMoney(invoice.total, currency)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Paid</dt>
              <dd>{formatMoney(invoice.amountPaid, currency)}</dd>
            </div>
            <div className="flex justify-between text-base font-semibold">
              <dt>Balance due</dt>
              <dd>{formatMoney(invoice.status === "VOID" ? 0 : invoice.balance, currency)}</dd>
            </div>
          </dl>
          {invoice.notes && <p className="mt-6 border-t border-slate-100 pt-4 text-sm text-slate-600">{invoice.notes}</p>}
        </Card>

        <Card className="no-print h-fit">
          <CardHeader title="Payments" description={`${invoice.payments.length} recorded`} />
          {invoice.payments.length === 0 ? (
            <p className="px-5 py-6 text-sm text-slate-500">No payments recorded yet.</p>
          ) : (
            <Table>
              <THead>
                <tr>
                  <Th>Date</Th>
                  <Th>Method</Th>
                  <Th className="text-right">Amount</Th>
                  {isAdmin && <Th />}
                </tr>
              </THead>
              <TBody>
                {invoice.payments.map((payment) => (
                  <tr key={payment.id}>
                    <Td>
                      {formatDate(payment.paidOn)}
                      {payment.reference && <p className="text-xs text-slate-500">{payment.reference}</p>}
                    </Td>
                    <Td>{PAYMENT_METHODS[payment.method]}</Td>
                    <Td className="text-right tabular-nums">{formatMoney(payment.amount, currency)}</Td>
                    {isAdmin && (
                      <Td className="w-8 px-2">
                        <button
                          type="button"
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                          aria-label="Remove payment"
                          onClick={() => confirmDeletePayment.open(payment.id)}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </Td>
                    )}
                  </tr>
                ))}
              </TBody>
            </Table>
          )}
        </Card>
      </div>

      <RecordPaymentModal open={recordPayment.isOpen} onClose={recordPayment.close} invoice={invoice} currency={currency} />
      <ConfirmDialog
        open={confirmVoid.isOpen}
        onClose={confirmVoid.close}
        title="Void this invoice?"
        message="A void invoice no longer counts towards the tenant's balance. This cannot be undone."
        confirmLabel="Void invoice"
        danger
        loading={voidInvoice.isPending}
        onConfirm={() => voidInvoice.mutate()}
      />
      <ConfirmDialog
        open={confirmDeletePayment.isOpen}
        onClose={confirmDeletePayment.close}
        title="Remove this payment?"
        message="Use this for payments entered by mistake. The invoice balance is restored."
        confirmLabel="Remove payment"
        danger
        loading={deletePayment.isPending}
        onConfirm={() => confirmDeletePayment.value && deletePayment.mutate(confirmDeletePayment.value)}
      />
    </>
  );
}
