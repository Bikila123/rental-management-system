"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { BUSINESS_CATEGORIES, options, type BusinessCategory } from "@/lib/constants";
import { useApiMutation } from "@/lib/mutations";
import { fromValue, toNullable, useForm } from "@/lib/use-form";
import { tenantsApi, type Tenant, type TenantInput } from "./api";

export function TenantFormModal({
  open,
  onClose,
  tenant,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  tenant?: Tenant;
  onSaved?: (tenant: Tenant) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={tenant ? "Edit tenant" : "New business tenant"} size="lg">
      <TenantForm
        tenant={tenant}
        onCancel={onClose}
        onDone={(saved) => {
          onSaved?.(saved);
          onClose();
        }}
      />
    </Modal>
  );
}

function TenantForm({ tenant, onDone, onCancel }: { tenant?: Tenant; onDone: (tenant: Tenant) => void; onCancel: () => void }) {
  const form = useForm({
    businessName: fromValue(tenant?.businessName),
    businessCategory: (tenant?.businessCategory ?? "RETAIL_STORE") as string,
    contactPerson: fromValue(tenant?.contactPerson),
    phone: fromValue(tenant?.phone),
    email: fromValue(tenant?.email),
    taxId: fromValue(tenant?.taxId),
    tradeLicenseNumber: fromValue(tenant?.tradeLicenseNumber),
    notes: fromValue(tenant?.notes),
  });
  const mutation = useApiMutation(
    (input: TenantInput) => (tenant ? tenantsApi.update(tenant.id, input) : tenantsApi.create(input)),
    { success: tenant ? "Tenant updated" : "Tenant added", onSuccess: onDone },
  );
  const errors = mutation.error?.fieldErrors ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    const { values } = form;
    mutation.mutate({
      businessName: values.businessName.trim(),
      businessCategory: values.businessCategory as BusinessCategory,
      contactPerson: toNullable(values.contactPerson),
      phone: toNullable(values.phone),
      email: toNullable(values.email),
      taxId: toNullable(values.taxId),
      tradeLicenseNumber: toNullable(values.tradeLicenseNumber),
      notes: toNullable(values.notes),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Business name" required error={errors.businessName}>
          {(props) => <Input {...props} {...form.field("businessName")} required placeholder="e.g. Bean There Cafe" />}
        </Field>
        <Field label="Business type" required error={errors.businessCategory}>
          {(props) => <Select {...props} {...form.field("businessCategory")} options={options(BUSINESS_CATEGORIES)} />}
        </Field>
        <Field label="Contact person" error={errors.contactPerson}>
          {(props) => <Input {...props} {...form.field("contactPerson")} autoComplete="name" />}
        </Field>
        <Field label="Phone" error={errors.phone}>
          {(props) => <Input {...props} {...form.field("phone")} type="tel" autoComplete="tel" />}
        </Field>
        <Field label="Email" error={errors.email}>
          {(props) => <Input {...props} {...form.field("email")} type="email" autoComplete="email" />}
        </Field>
        <Field label="Tax ID (TIN)" error={errors.taxId}>
          {(props) => <Input {...props} {...form.field("taxId")} />}
        </Field>
        <Field label="Trade license number" error={errors.tradeLicenseNumber}>
          {(props) => <Input {...props} {...form.field("tradeLicenseNumber")} />}
        </Field>
      </div>
      <Field label="Notes" error={errors.notes}>
        {(props) => <Textarea {...props} {...form.field("notes")} rows={2} />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          {tenant ? "Save changes" : "Add tenant"}
        </Button>
      </div>
    </form>
  );
}
