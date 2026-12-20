"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { useApiMutation } from "@/lib/mutations";
import { fromValue, toNullable, useForm } from "@/lib/use-form";
import { buildingsApi, type Building, type BuildingInput } from "./api";

export function BuildingFormModal({
  open,
  onClose,
  building,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  building?: Building;
  onSaved?: (building: Building) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={building ? "Edit building" : "New building"} size="lg">
      <BuildingForm building={building} onDone={(saved) => { onSaved?.(saved); onClose(); }} onCancel={onClose} />
    </Modal>
  );
}

function BuildingForm({ building, onDone, onCancel }: { building?: Building; onDone: (b: Building) => void; onCancel: () => void }) {
  const form = useForm({
    name: fromValue(building?.name),
    code: fromValue(building?.code),
    address: fromValue(building?.address),
    city: fromValue(building?.city),
    floorsCount: fromValue(building?.floorsCount ?? 3),
    basementFloors: fromValue(building?.basementFloors ?? 0),
    description: fromValue(building?.description),
  });
  const mutation = useApiMutation(
    (input: BuildingInput) => (building ? buildingsApi.update(building.id, input) : buildingsApi.create(input)),
    { success: building ? "Building updated" : "Building created", onSuccess: onDone },
  );
  const errors = mutation.error?.fieldErrors ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    const { values } = form;
    mutation.mutate({
      name: values.name.trim(),
      code: toNullable(values.code),
      address: toNullable(values.address),
      city: toNullable(values.city),
      floorsCount: Number(values.floorsCount),
      basementFloors: Number(values.basementFloors || 0),
      description: toNullable(values.description),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Building name" required error={errors.name} className="sm:col-span-2">
          {(props) => <Input {...props} {...form.field("name")} required placeholder="e.g. Sunrise Tower" />}
        </Field>
        <Field label="Short code" error={errors.code}>
          {(props) => <Input {...props} {...form.field("code")} placeholder="ST" />}
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Street address" error={errors.address}>
          {(props) => <Input {...props} {...form.field("address")} />}
        </Field>
        <Field label="City" error={errors.city}>
          {(props) => <Input {...props} {...form.field("city")} />}
        </Field>
        <Field label="Floors above ground" hint="Including the ground floor (G)" required error={errors.floorsCount}>
          {(props) => <Input {...props} {...form.field("floorsCount")} type="number" min={1} max={200} required />}
        </Field>
        <Field label="Basement levels" error={errors.basementFloors}>
          {(props) => <Input {...props} {...form.field("basementFloors")} type="number" min={0} max={10} />}
        </Field>
      </div>
      <Field label="Description" error={errors.description}>
        {(props) => <Textarea {...props} {...form.field("description")} rows={3} />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          {building ? "Save changes" : "Create building"}
        </Button>
      </div>
    </form>
  );
}
