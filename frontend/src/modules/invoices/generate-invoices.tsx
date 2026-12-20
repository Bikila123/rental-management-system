"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { formatMoney, formatMonth, todayIso } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { useCurrency } from "@/modules/organization/api";
import { invoicesApi, type GenerateResult } from "./api";

export function GenerateInvoicesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Generate rent invoices" size="lg">
      <GenerateForm onClose={onClose} />
    </Modal>
  );
}

function GenerateForm({ onClose }: { onClose: () => void }) {
  const currency = useCurrency();
  const [month, setMonth] = useState(todayIso().slice(0, 7));
  const [result, setResult] = useState<GenerateResult | null>(null);
  const mutation = useApiMutation((value: string) => invoicesApi.generate(value), { onSuccess: setResult });

  function submit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate(month);
  }

  if (result) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl bg-emerald-50 p-4 text-emerald-800">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div className="text-sm">
            <p className="font-medium">
              {result.createdCount} invoice{result.createdCount === 1 ? "" : "s"} created for {formatMonth(result.month, "long")} ·{" "}
              {formatMoney(result.totalAmount, currency)}
            </p>
            {result.skippedCount > 0 && <p className="mt-0.5">{result.skippedCount} billing period(s) were already invoiced and skipped.</p>}
          </div>
        </div>
        {result.invoices.length > 0 && (
          <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 text-sm">
            {result.invoices.map((invoice) => (
              <li key={invoice.id} className="flex items-center justify-between px-3 py-2">
                <Link href={`/invoices/${invoice.id}`} onClick={onClose} className="hover:text-brand-600">
                  <span className="font-medium">{invoice.invoiceNumber}</span> · {invoice.businessName} · Room {invoice.roomNumber}
                </Link>
                <span className="tabular-nums">{formatMoney(invoice.total, currency)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end">
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-slate-600">
        Creates an invoice for every active lease whose billing period starts in the selected month — monthly leases every month,
        quarterly, semi-annual and yearly leases when their cycle comes round. Rent, service charge and tax are included.
        Periods that are already invoiced are skipped, so running it twice is safe.
      </p>
      <FormError message={mutation.error?.message} />
      <Field label="Billing month" required>
        {(props) => <Input {...props} type="month" value={month} onChange={(event) => setMonth(event.target.value)} required className="max-w-xs" />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          Generate invoices
        </Button>
      </div>
    </form>
  );
}
