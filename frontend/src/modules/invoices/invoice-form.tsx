"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { addDaysIso, formatMoney, todayIso } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { toNullable, useForm } from "@/lib/use-form";
import { useLeases } from "@/modules/leases/api";
import { useCurrency, useOrganization } from "@/modules/organization/api";
import { useTenantOptions } from "@/modules/tenants/api";
import { invoicesApi, type InvoiceInput } from "./api";

const QUICK_ITEMS = ["Electricity", "Water", "Generator fuel", "Cleaning", "Repairs", "Signage", "Parking"];

/** One-off invoice: utilities, repairs, signage, deposits… */
export function InvoiceFormModal({
  open,
  onClose,
  tenantId,
  leaseId,
}: {
  open: boolean;
  onClose: () => void;
  tenantId?: string;
  leaseId?: string;
}) {
  return (
    <Modal open={open} onClose={onClose} title="New invoice" description="For utilities, repairs or any other charge." size="xl">
      <InvoiceForm tenantId={tenantId} leaseId={leaseId} onDone={onClose} />
    </Modal>
  );
}

interface Line {
  key: number;
  description: string;
  quantity: string;
  unitPrice: string;
}

function InvoiceForm({ tenantId, leaseId, onDone }: { tenantId?: string; leaseId?: string; onDone: () => void }) {
  const router = useRouter();
  const currency = useCurrency();
  const { data: organization } = useOrganization();
  const tenantOptions = useTenantOptions();
  const issueDate = todayIso();
  const form = useForm({
    tenantId: tenantId ?? "",
    leaseId: leaseId ?? "",
    issueDate,
    dueDate: addDaysIso(issueDate, 14),
    applyTax: true,
    notes: "",
  });
  const leases = useLeases({ tenantId: form.values.tenantId || undefined, status: "ACTIVE", pageSize: 50 });
  const leaseOptions = form.values.tenantId
    ? (leases.data?.data ?? []).map((lease) => ({ value: lease.id, label: `Room ${lease.room.roomNumber} · ${lease.building.name}` }))
    : [];
  const [lines, setLines] = useState<Line[]>([{ key: 0, description: "", quantity: "1", unitPrice: "" }]);
  const mutation = useApiMutation((input: InvoiceInput) => invoicesApi.create(input), {
    success: (invoice) => `Invoice ${invoice.invoiceNumber} created`,
    onSuccess: (invoice) => {
      onDone();
      router.push(`/invoices/${invoice.id}`);
    },
  });
  const errors = mutation.error?.fieldErrors ?? {};

  const subtotal = lines.reduce((sum, line) => sum + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), 0);
  const taxRate = form.values.applyTax ? (organization?.taxRate ?? 0) : 0;
  const tax = Math.round(subtotal * taxRate) / 100;

  const updateLine = (key: number, changes: Partial<Line>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...changes } : line)));
  const addLine = (description = "") =>
    setLines((current) => {
      const empty = current.find((line) => !line.description && !line.unitPrice);
      if (empty && description) return current.map((line) => (line.key === empty.key ? { ...line, description } : line));
      return [...current, { key: Date.now(), description, quantity: "1", unitPrice: "" }];
    });

  function submit(event: FormEvent) {
    event.preventDefault();
    const { values } = form;
    mutation.mutate({
      tenantId: values.tenantId,
      leaseId: values.leaseId || null,
      issueDate: values.issueDate,
      dueDate: values.dueDate,
      applyTax: values.applyTax,
      notes: toNullable(values.notes),
      items: lines
        .filter((line) => line.description.trim())
        .map((line) => ({ description: line.description.trim(), quantity: Number(line.quantity) || 1, unitPrice: Number(line.unitPrice) || 0 })),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tenant" required error={errors.tenantId}>
          {(props) => (
            <Select
              {...props}
              value={form.values.tenantId}
              onChange={(event) => form.setValues((current) => ({ ...current, tenantId: event.target.value, leaseId: "" }))}
              required
              disabled={Boolean(tenantId)}
              options={tenantOptions}
              placeholder="Select a tenant"
            />
          )}
        </Field>
        <Field label="Room / lease" error={errors.leaseId} hint="Optional — links the charge to a room">
          {(props) => (
            <Select {...props} {...form.field("leaseId")} disabled={!form.values.tenantId || Boolean(leaseId)} options={leaseOptions} placeholder="Not linked" />
          )}
        </Field>
        <Field label="Issue date" required error={errors.issueDate}>
          {(props) => <Input {...props} {...form.field("issueDate")} type="date" required />}
        </Field>
        <Field label="Due date" required error={errors.dueDate}>
          {(props) => <Input {...props} {...form.field("dueDate")} type="date" required min={form.values.issueDate} />}
        </Field>
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-sm font-medium text-slate-700">Line items</span>
          {QUICK_ITEMS.map((item) => (
            <button key={item} type="button" onClick={() => addLine(item)} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600 hover:bg-slate-200">
              + {item}
            </button>
          ))}
        </div>
        {errors.items && <p className="mb-2 text-xs text-rose-600">{errors.items}</p>}
        <div className="space-y-2">
          <div className="hidden grid-cols-[1fr_6rem_8rem_7rem_2rem] gap-2 text-xs font-medium text-slate-500 sm:grid">
            <span>Description</span>
            <span>Qty</span>
            <span>Unit price</span>
            <span className="text-right">Amount</span>
          </div>
          {lines.map((line) => (
            <div key={line.key} className="grid grid-cols-[1fr_6rem_8rem_7rem_2rem] items-center gap-2">
              <Input value={line.description} onChange={(event) => updateLine(line.key, { description: event.target.value })} placeholder="Description" aria-label="Description" />
              <Input value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} type="number" min={0.01} step="0.01" aria-label="Quantity" />
              <Input value={line.unitPrice} onChange={(event) => updateLine(line.key, { unitPrice: event.target.value })} type="number" min={0} step="0.01" aria-label="Unit price" />
              <span className="text-right text-sm tabular-nums text-slate-700">
                {formatMoney((Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), currency)}
              </span>
              <button
                type="button"
                onClick={() => setLines((current) => (current.length > 1 ? current.filter((item) => item.key !== line.key) : current))}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                aria-label="Remove line"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
        <Button variant="ghost" size="sm" className="mt-2" icon={<Plus className="size-4" />} onClick={() => addLine()}>
          Add line
        </Button>
      </div>

      <div className="flex flex-col items-end gap-1 border-t border-slate-100 pt-3 text-sm">
        <label className="mb-1 flex items-center gap-2 text-slate-600">
          <input type="checkbox" {...form.checkbox("applyTax")} className="size-4 rounded border-slate-300" />
          Apply tax ({organization?.taxRate ?? 0}%)
        </label>
        <p className="text-slate-600">
          Subtotal <span className="ml-4 inline-block w-28 text-right tabular-nums">{formatMoney(subtotal, currency)}</span>
        </p>
        <p className="text-slate-600">
          Tax <span className="ml-4 inline-block w-28 text-right tabular-nums">{formatMoney(tax, currency)}</span>
        </p>
        <p className="font-semibold">
          Total <span className="ml-4 inline-block w-28 text-right tabular-nums">{formatMoney(subtotal + tax, currency)}</span>
        </p>
      </div>
      <Field label="Notes" error={errors.notes}>
        {(props) => <Textarea {...props} {...form.field("notes")} rows={2} />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          Create invoice
        </Button>
      </div>
    </form>
  );
}
