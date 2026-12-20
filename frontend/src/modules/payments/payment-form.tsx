"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { options, PAYMENT_METHODS, type PaymentMethod } from "@/lib/constants";
import { formatMoney, todayIso } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { toNullable, useForm } from "@/lib/use-form";
import { paymentsApi, type PaymentInput } from "./api";

export function RecordPaymentModal({
  open,
  onClose,
  invoice,
  currency,
}: {
  open: boolean;
  onClose: () => void;
  invoice: { id: string; invoiceNumber: string; balance: number; tenant: { businessName: string } };
  currency: string;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record payment"
      description={`${invoice.invoiceNumber} · ${invoice.tenant.businessName} · ${formatMoney(invoice.balance, currency)} due`}
    >
      <PaymentForm invoice={invoice} currency={currency} onDone={onClose} />
    </Modal>
  );
}

function PaymentForm({
  invoice,
  currency,
  onDone,
}: {
  invoice: { id: string; balance: number };
  currency: string;
  onDone: () => void;
}) {
  const form = useForm({ amount: String(invoice.balance), paidOn: todayIso(), method: "BANK_TRANSFER", reference: "", notes: "" });
  const mutation = useApiMutation((input: PaymentInput) => paymentsApi.create(input), {
    success: (payment) => `Payment of ${formatMoney(payment.amount, currency)} recorded`,
    onSuccess: onDone,
  });
  const errors = mutation.error?.fieldErrors ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    const { values } = form;
    mutation.mutate({
      invoiceId: invoice.id,
      amount: Number(values.amount),
      paidOn: values.paidOn,
      method: values.method as PaymentMethod,
      reference: toNullable(values.reference),
      notes: toNullable(values.notes),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Amount (${currency})`} required error={errors.amount}>
          {(props) => <Input {...props} {...form.field("amount")} type="number" min={0.01} max={invoice.balance} step="0.01" required />}
        </Field>
        <Field label="Paid on" required error={errors.paidOn}>
          {(props) => <Input {...props} {...form.field("paidOn")} type="date" max={todayIso()} required />}
        </Field>
        <Field label="Method" error={errors.method}>
          {(props) => <Select {...props} {...form.field("method")} options={options(PAYMENT_METHODS)} />}
        </Field>
        <Field label="Reference" error={errors.reference} hint="Receipt, transfer or cheque number">
          {(props) => <Input {...props} {...form.field("reference")} />}
        </Field>
      </div>
      <Field label="Notes" error={errors.notes}>
        {(props) => <Textarea {...props} {...form.field("notes")} rows={2} />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          Record payment
        </Button>
      </div>
    </form>
  );
}
