"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { BILLING_CYCLES, ROOM_STATUSES } from "@/lib/constants";
import { addDaysIso, addMonthsIso, floorShort, formatMoney, todayIso } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { fromValue, toNullable, toNumber, useForm } from "@/lib/use-form";
import { useBuildingOptions } from "@/modules/buildings/api";
import { useCurrency } from "@/modules/organization/api";
import { useRooms, type Room } from "@/modules/rooms/api";
import { useTenantOptions } from "@/modules/tenants/api";
import { leasesApi, type Lease, type LeaseInput, type LeaseUpdate } from "./api";

const cycleOptions = Object.entries(BILLING_CYCLES).map(([value, label]) => ({ value, label }));

/* ---------- create ---------------------------------------------------------- */

export function NewLeaseModal({
  open,
  onClose,
  room,
  tenantId,
}: {
  open: boolean;
  onClose: () => void;
  room?: Pick<Room, "id" | "buildingId" | "roomNumber" | "monthlyRent">;
  tenantId?: string;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={room ? `Lease room ${room.roomNumber}` : "New lease"}
      description="The room becomes occupied (or reserved, for a future start date)."
      size="lg"
    >
      <NewLeaseForm room={room} tenantId={tenantId} onDone={onClose} />
    </Modal>
  );
}

function NewLeaseForm({
  room,
  tenantId,
  onDone,
}: {
  room?: Pick<Room, "id" | "buildingId" | "roomNumber" | "monthlyRent">;
  tenantId?: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const currency = useCurrency();
  const start = todayIso();
  const form = useForm({
    tenantId: tenantId ?? "",
    buildingId: room?.buildingId ?? "",
    roomId: room?.id ?? "",
    startDate: start,
    endDate: addDaysIso(addMonthsIso(start, 12), -1),
    monthlyRent: fromValue(room?.monthlyRent),
    serviceCharge: "0",
    securityDeposit: room ? String(room.monthlyRent * 2) : "0",
    billingCycleMonths: "1",
    paymentDueDays: "5",
    notes: "",
  });
  const tenantOptions = useTenantOptions();
  const buildingOptions = useBuildingOptions();
  const rooms = useRooms({ buildingId: form.values.buildingId, pageSize: 500 }, Boolean(form.values.buildingId) && !room);
  const roomList = rooms.data?.data ?? [];
  // Vacant rooms first; taken rooms stay selectable for leases that start after the current one ends.
  const roomOptions = roomList
    .filter((item) => item.status !== "MAINTENANCE")
    .sort((a, b) => Number(a.status !== "VACANT") - Number(b.status !== "VACANT"))
    .map((item) => ({
      value: item.id,
      label: `${item.roomNumber} · floor ${floorShort(item.floor)} · ${ROOM_STATUSES[item.status].label}${
        item.currentLease ? ` (${item.currentLease.tenant.businessName})` : ""
      }`,
    }));

  const mutation = useApiMutation((input: LeaseInput) => leasesApi.create(input), {
    success: "Lease created",
    onSuccess: (lease) => {
      onDone();
      router.push(`/leases/${lease.id}`);
    },
  });
  const errors = mutation.error?.fieldErrors ?? {};

  function selectRoom(roomId: string) {
    const selected = roomList.find((item) => item.id === roomId);
    form.setValues((current) => ({
      ...current,
      roomId,
      monthlyRent: selected ? String(selected.monthlyRent) : current.monthlyRent,
      securityDeposit: selected ? String(selected.monthlyRent * 2) : current.securityDeposit,
    }));
  }

  function setTerm(years: number) {
    form.set("endDate", addDaysIso(addMonthsIso(form.values.startDate, years * 12), -1));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const { values } = form;
    mutation.mutate({
      tenantId: values.tenantId,
      roomId: values.roomId,
      startDate: values.startDate,
      endDate: values.endDate,
      monthlyRent: toNumber(values.monthlyRent),
      serviceCharge: toNumber(values.serviceCharge) ?? 0,
      securityDeposit: toNumber(values.securityDeposit) ?? 0,
      billingCycleMonths: Number(values.billingCycleMonths),
      paymentDueDays: Number(values.paymentDueDays || 0),
      notes: toNullable(values.notes),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
      <Field label="Business tenant" required error={errors.tenantId}>
        {(props) => (
          <Select {...props} {...form.field("tenantId")} required disabled={Boolean(tenantId)} options={tenantOptions} placeholder="Select a tenant" />
        )}
      </Field>
      {!room && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Building" required>
            {(props) => (
              <Select
                {...props}
                value={form.values.buildingId}
                onChange={(event) => form.setValues((current) => ({ ...current, buildingId: event.target.value, roomId: "" }))}
                required
                options={buildingOptions}
                placeholder="Select a building"
              />
            )}
          </Field>
          <Field label="Room" required error={errors.roomId}>
            {(props) => (
              <Select
                {...props}
                value={form.values.roomId}
                onChange={(event) => selectRoom(event.target.value)}
                required
                disabled={!form.values.buildingId}
                options={roomOptions}
                placeholder={rooms.isFetching ? "Loading rooms…" : "Select a room"}
              />
            )}
          </Field>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start date" required error={errors.startDate}>
          {(props) => <Input {...props} {...form.field("startDate")} type="date" required />}
        </Field>
        <Field label="End date" required error={errors.endDate}>
          {(props) => <Input {...props} {...form.field("endDate")} type="date" required />}
        </Field>
      </div>
      <div className="-mt-1 flex gap-2 text-xs">
        <span className="py-1 text-slate-500">Term:</span>
        {[1, 2, 3, 5].map((years) => (
          <button key={years} type="button" onClick={() => setTerm(years)} className="rounded-md bg-slate-100 px-2 py-1 text-slate-600 hover:bg-slate-200">
            {years} year{years > 1 ? "s" : ""}
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={`Monthly rent (${currency})`} error={errors.monthlyRent} hint="Defaults to the room's asking rent">
          {(props) => <Input {...props} {...form.field("monthlyRent")} type="number" min={0} step="0.01" />}
        </Field>
        <Field label="Service charge / month" error={errors.serviceCharge}>
          {(props) => <Input {...props} {...form.field("serviceCharge")} type="number" min={0} step="0.01" />}
        </Field>
        <Field label="Security deposit" error={errors.securityDeposit}>
          {(props) => <Input {...props} {...form.field("securityDeposit")} type="number" min={0} step="0.01" />}
        </Field>
        <Field label="Billing cycle" error={errors.billingCycleMonths}>
          {(props) => <Select {...props} {...form.field("billingCycleMonths")} options={cycleOptions} />}
        </Field>
        <Field label="Payment due (days)" error={errors.paymentDueDays} hint="After each period starts">
          {(props) => <Input {...props} {...form.field("paymentDueDays")} type="number" min={0} max={90} />}
        </Field>
      </div>
      {form.values.monthlyRent && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
          Each {BILLING_CYCLES[Number(form.values.billingCycleMonths)].toLowerCase()} invoice:{" "}
          <span className="font-medium text-slate-900">
            {formatMoney(
              ((toNumber(form.values.monthlyRent) ?? 0) + (toNumber(form.values.serviceCharge) ?? 0)) *
                Number(form.values.billingCycleMonths),
              currency,
            )}
          </span>{" "}
          before tax
        </p>
      )}
      <Field label="Notes" error={errors.notes}>
        {(props) => <Textarea {...props} {...form.field("notes")} rows={2} />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          Create lease
        </Button>
      </div>
    </form>
  );
}

/* ---------- edit / extend ---------------------------------------------------- */

export function EditLeaseModal({ open, onClose, lease }: { open: boolean; onClose: () => void; lease: Lease }) {
  return (
    <Modal open={open} onClose={onClose} title="Edit lease" description="Extend the term or change the rent for future invoices." size="lg">
      <EditLeaseForm lease={lease} onDone={onClose} />
    </Modal>
  );
}

function EditLeaseForm({ lease, onDone }: { lease: Lease; onDone: () => void }) {
  const form = useForm({
    endDate: lease.endDate,
    monthlyRent: String(lease.monthlyRent),
    serviceCharge: String(lease.serviceCharge),
    securityDeposit: String(lease.securityDeposit),
    billingCycleMonths: String(lease.billingCycleMonths),
    paymentDueDays: String(lease.paymentDueDays),
    notes: fromValue(lease.notes),
  });
  const mutation = useApiMutation((input: LeaseUpdate) => leasesApi.update(lease.id, input), {
    success: "Lease updated",
    onSuccess: onDone,
  });
  const errors = mutation.error?.fieldErrors ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    const { values } = form;
    mutation.mutate({
      endDate: values.endDate,
      monthlyRent: toNumber(values.monthlyRent),
      serviceCharge: toNumber(values.serviceCharge) ?? 0,
      securityDeposit: toNumber(values.securityDeposit) ?? 0,
      billingCycleMonths: Number(values.billingCycleMonths),
      paymentDueDays: Number(values.paymentDueDays || 0),
      notes: toNullable(values.notes),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="End date" required error={errors.endDate}>
          {(props) => <Input {...props} {...form.field("endDate")} type="date" required min={lease.startDate} />}
        </Field>
        <Field label="Monthly rent" error={errors.monthlyRent}>
          {(props) => <Input {...props} {...form.field("monthlyRent")} type="number" min={0} step="0.01" />}
        </Field>
        <Field label="Service charge / month" error={errors.serviceCharge}>
          {(props) => <Input {...props} {...form.field("serviceCharge")} type="number" min={0} step="0.01" />}
        </Field>
        <Field label="Security deposit" error={errors.securityDeposit}>
          {(props) => <Input {...props} {...form.field("securityDeposit")} type="number" min={0} step="0.01" />}
        </Field>
        <Field label="Billing cycle" error={errors.billingCycleMonths}>
          {(props) => <Select {...props} {...form.field("billingCycleMonths")} options={cycleOptions} />}
        </Field>
        <Field label="Payment due (days)" error={errors.paymentDueDays}>
          {(props) => <Input {...props} {...form.field("paymentDueDays")} type="number" min={0} max={90} />}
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
          Save changes
        </Button>
      </div>
    </form>
  );
}

/* ---------- terminate ------------------------------------------------------- */

export function TerminateLeaseModal({ open, onClose, lease }: { open: boolean; onClose: () => void; lease: Lease }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Terminate lease"
      description={`${lease.tenant.businessName} · Room ${lease.room.roomNumber}. The room is freed immediately.`}
    >
      <TerminateForm lease={lease} onDone={onClose} />
    </Modal>
  );
}

function TerminateForm({ lease, onDone }: { lease: Lease; onDone: () => void }) {
  const form = useForm({ terminationDate: todayIso(), reason: "" });
  const mutation = useApiMutation(
    (input: { terminationDate: string; reason?: string }) => leasesApi.terminate(lease.id, input),
    { success: "Lease terminated", onSuccess: onDone },
  );
  const errors = mutation.error?.fieldErrors ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate({ terminationDate: form.values.terminationDate, reason: form.values.reason.trim() || undefined });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
      <Field label="Termination date" required error={errors.terminationDate} hint="Today or earlier. To end later, shorten the end date instead.">
        {(props) => <Input {...props} {...form.field("terminationDate")} type="date" max={todayIso()} required />}
      </Field>
      <Field label="Reason" error={errors.reason}>
        {(props) => <Textarea {...props} {...form.field("reason")} rows={3} placeholder="e.g. Business relocated" />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" loading={mutation.isPending}>
          Terminate lease
        </Button>
      </div>
    </form>
  );
}
