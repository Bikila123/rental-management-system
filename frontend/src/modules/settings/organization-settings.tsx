"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { Card, CardHeader, ErrorState, PageLoader } from "@/components/ui/primitives";
import { CURRENCIES } from "@/lib/constants";
import { useApiMutation } from "@/lib/mutations";
import { fromValue, toNullable, useForm } from "@/lib/use-form";
import { usePermissions } from "@/modules/auth/api";
import { organizationApi, useOrganization, type Organization, type OrganizationInput } from "@/modules/organization/api";

export function OrganizationSettings() {
  const { data, isLoading, error, refetch } = useOrganization();
  if (isLoading) return <PageLoader />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  // Keyed so the form picks up fresh values after a save elsewhere.
  return <OrganizationForm key={data.id} organization={data} />;
}

function OrganizationForm({ organization }: { organization: Organization }) {
  const { isAdmin } = usePermissions();
  const form = useForm({
    name: organization.name,
    currency: organization.currency,
    taxRate: fromValue(organization.taxRate),
    invoicePrefix: organization.invoicePrefix,
    email: fromValue(organization.email),
    phone: fromValue(organization.phone),
    address: fromValue(organization.address),
  });
  const mutation = useApiMutation((input: OrganizationInput) => organizationApi.update(input), { success: "Organization saved" });
  const errors = mutation.error?.fieldErrors ?? {};
  const currencies = CURRENCIES.includes(organization.currency) ? CURRENCIES : [organization.currency, ...CURRENCIES];

  function submit(event: FormEvent) {
    event.preventDefault();
    const { values } = form;
    mutation.mutate({
      name: values.name.trim(),
      currency: values.currency,
      taxRate: Number(values.taxRate || 0),
      invoicePrefix: values.invoicePrefix.trim(),
      email: toNullable(values.email),
      phone: toNullable(values.phone),
      address: toNullable(values.address),
    });
  }

  return (
    <Card>
      <CardHeader title="Organization profile" description="Shown on invoices you send to tenants." />
      <form onSubmit={submit} className="space-y-4 p-5">
        <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
        <fieldset disabled={!isAdmin} className="grid gap-4 sm:grid-cols-2">
          <Field label="Business center name" required error={errors.name} className="sm:col-span-2">
            {(props) => <Input {...props} {...form.field("name")} required />}
          </Field>
          <Field label="Currency" error={errors.currency}>
            {(props) => <Select {...props} {...form.field("currency")} options={currencies.map((code) => ({ value: code, label: code }))} />}
          </Field>
          <Field label="Tax rate (%)" hint="Applied to new invoices when tax is enabled" error={errors.taxRate}>
            {(props) => <Input {...props} {...form.field("taxRate")} type="number" min={0} max={100} step="0.01" />}
          </Field>
          <Field label="Invoice number prefix" hint={`Invoices look like ${form.values.invoicePrefix.toUpperCase() || "INV"}-2026-00001`} error={errors.invoicePrefix}>
            {(props) => <Input {...props} {...form.field("invoicePrefix")} maxLength={10} required />}
          </Field>
          <Field label="Billing email" error={errors.email}>
            {(props) => <Input {...props} {...form.field("email")} type="email" />}
          </Field>
          <Field label="Phone" error={errors.phone}>
            {(props) => <Input {...props} {...form.field("phone")} />}
          </Field>
          <Field label="Address" error={errors.address} className="sm:col-span-2">
            {(props) => <Textarea {...props} {...form.field("address")} rows={2} />}
          </Field>
        </fieldset>
        {isAdmin ? (
          <div className="flex justify-end">
            <Button type="submit" loading={mutation.isPending}>
              Save changes
            </Button>
          </div>
        ) : (
          <p className="text-sm text-slate-500">Only owners and admins can change organization settings.</p>
        )}
      </form>
    </Card>
  );
}
