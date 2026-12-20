"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { options, ROOM_TYPES, type RoomType } from "@/lib/constants";
import { floorLabel } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { fromValue, toNullable, toNumber, useForm } from "@/lib/use-form";
import { useBuilding, useBuildingOptions } from "@/modules/buildings/api";
import { roomsApi, type BulkRoomInput, type Room, type RoomInput } from "./api";

function useFloorOptions(buildingId: string) {
  const { data: building } = useBuilding(buildingId);
  if (!buildingId || !building) return [];
  const floors: number[] = [];
  for (let floor = building.floorsCount - 1; floor >= -building.basementFloors; floor--) floors.push(floor);
  return floors.map((floor) => ({ value: String(floor), label: floorLabel(floor) }));
}

/* ---------- single room (create / edit) ----------------------------------- */

export function RoomFormModal({
  open,
  onClose,
  room,
  buildingId,
  floor,
}: {
  open: boolean;
  onClose: () => void;
  room?: Room;
  buildingId?: string;
  floor?: number;
}) {
  return (
    <Modal open={open} onClose={onClose} title={room ? `Edit room ${room.roomNumber}` : "Add a room"} size="lg">
      <RoomForm room={room} buildingId={buildingId} floor={floor} onDone={onClose} />
    </Modal>
  );
}

function RoomForm({ room, buildingId, floor, onDone }: { room?: Room; buildingId?: string; floor?: number; onDone: () => void }) {
  const form = useForm({
    buildingId: room?.buildingId ?? buildingId ?? "",
    roomNumber: fromValue(room?.roomNumber),
    floor: fromValue(room?.floor ?? floor ?? 0),
    type: (room?.type ?? "SHOP") as string,
    areaSqm: fromValue(room?.areaSqm),
    monthlyRent: fromValue(room?.monthlyRent),
    description: fromValue(room?.description),
  });
  const buildingOptions = useBuildingOptions();
  const floorOptions = useFloorOptions(form.values.buildingId);
  const mutation = useApiMutation(
    (input: RoomInput) => {
      if (!room) return roomsApi.create(input);
      // A room never moves between buildings, so the update omits buildingId.
      const changes: Omit<RoomInput, "buildingId"> & { buildingId?: string } = { ...input };
      delete changes.buildingId;
      return roomsApi.update(room.id, changes);
    },
    { success: room ? "Room updated" : "Room added", onSuccess: onDone },
  );
  const errors = mutation.error?.fieldErrors ?? {};

  function submit(event: FormEvent) {
    event.preventDefault();
    const { values } = form;
    mutation.mutate({
      buildingId: values.buildingId,
      roomNumber: values.roomNumber.trim(),
      floor: Number(values.floor),
      type: values.type as RoomType,
      areaSqm: toNumber(values.areaSqm) ?? null,
      monthlyRent: toNumber(values.monthlyRent) ?? 0,
      description: toNullable(values.description),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Building" required error={errors.buildingId}>
          {(props) => (
            <Select {...props} {...form.field("buildingId")} required disabled={Boolean(room)} options={buildingOptions} placeholder="Select a building" />
          )}
        </Field>
        <Field label="Floor" required error={errors.floor}>
          {(props) => <Select {...props} {...form.field("floor")} required options={floorOptions} disabled={!form.values.buildingId} />}
        </Field>
        <Field label="Room number" required error={errors.roomNumber} hint="e.g. 101, G-04, A-12">
          {(props) => <Input {...props} {...form.field("roomNumber")} required />}
        </Field>
        <Field label="Space type" error={errors.type}>
          {(props) => <Select {...props} {...form.field("type")} options={options(ROOM_TYPES)} />}
        </Field>
        <Field label="Area (m²)" error={errors.areaSqm}>
          {(props) => <Input {...props} {...form.field("areaSqm")} type="number" min={0} step="0.01" />}
        </Field>
        <Field label="Asking rent / month" error={errors.monthlyRent}>
          {(props) => <Input {...props} {...form.field("monthlyRent")} type="number" min={0} step="0.01" />}
        </Field>
      </div>
      <Field label="Description" error={errors.description}>
        {(props) => <Textarea {...props} {...form.field("description")} rows={2} placeholder="Frontage, fit-out, utilities…" />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          {room ? "Save changes" : "Add room"}
        </Button>
      </div>
    </form>
  );
}

/* ---------- bulk add: a numbered run of rooms on one floor ------------------ */

export function BulkRoomsModal({
  open,
  onClose,
  buildingId,
  floor,
}: {
  open: boolean;
  onClose: () => void;
  buildingId?: string;
  floor?: number;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Add rooms in bulk" description="Create a numbered run of rooms on one floor." size="lg">
      <BulkRoomsForm buildingId={buildingId} floor={floor} onDone={onClose} />
    </Modal>
  );
}

function BulkRoomsForm({ buildingId, floor, onDone }: { buildingId?: string; floor?: number; onDone: () => void }) {
  const initialFloor = floor ?? 1;
  const form = useForm({
    buildingId: buildingId ?? "",
    floor: String(initialFloor),
    prefix: initialFloor === 0 ? "G-" : "",
    startNumber: initialFloor <= 0 ? "1" : String(initialFloor * 100 + 1),
    count: "10",
    type: "SHOP",
    areaSqm: "",
    monthlyRent: "",
  });
  const buildingOptions = useBuildingOptions();
  const floorOptions = useFloorOptions(form.values.buildingId);
  const mutation = useApiMutation((input: BulkRoomInput) => roomsApi.bulkCreate(input), {
    success: (rooms) => `${rooms.length} rooms added`,
    onSuccess: onDone,
  });
  const errors = mutation.error?.fieldErrors ?? {};

  const start = Number(form.values.startNumber) || 0;
  const count = Math.max(0, Math.min(200, Number(form.values.count) || 0));
  const preview =
    count > 0
      ? count <= 4
        ? Array.from({ length: count }, (_, index) => `${form.values.prefix}${start + index}`).join(", ")
        : `${form.values.prefix}${start}, ${form.values.prefix}${start + 1}, … ${form.values.prefix}${start + count - 1}`
      : "—";

  function changeFloor(value: string) {
    const next = Number(value);
    form.setValues((current) => ({
      ...current,
      floor: value,
      prefix: next === 0 ? "G-" : next < 0 ? `B${-next}-` : "",
      startNumber: next <= 0 ? "1" : String(next * 100 + 1),
    }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const { values } = form;
    mutation.mutate({
      buildingId: values.buildingId,
      floor: Number(values.floor),
      prefix: values.prefix.trim(),
      startNumber: Number(values.startNumber),
      count: Number(values.count),
      type: values.type as RoomType,
      areaSqm: toNumber(values.areaSqm) ?? null,
      monthlyRent: toNumber(values.monthlyRent) ?? 0,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Building" required error={errors.buildingId}>
          {(props) => <Select {...props} {...form.field("buildingId")} required options={buildingOptions} placeholder="Select a building" />}
        </Field>
        <Field label="Floor" required error={errors.floor}>
          {(props) => (
            <Select
              {...props}
              value={form.values.floor}
              onChange={(event) => changeFloor(event.target.value)}
              required
              options={floorOptions}
              disabled={!form.values.buildingId}
            />
          )}
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Prefix" error={errors.prefix} hint="Optional">
          {(props) => <Input {...props} {...form.field("prefix")} placeholder="G-" />}
        </Field>
        <Field label="First number" required error={errors.startNumber}>
          {(props) => <Input {...props} {...form.field("startNumber")} type="number" min={0} required />}
        </Field>
        <Field label="How many rooms" required error={errors.count}>
          {(props) => <Input {...props} {...form.field("count")} type="number" min={1} max={200} required />}
        </Field>
      </div>
      <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
        Rooms to create: <span className="font-medium text-slate-900">{preview}</span>
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Space type" error={errors.type}>
          {(props) => <Select {...props} {...form.field("type")} options={options(ROOM_TYPES)} />}
        </Field>
        <Field label="Area each (m²)" error={errors.areaSqm}>
          {(props) => <Input {...props} {...form.field("areaSqm")} type="number" min={0} step="0.01" />}
        </Field>
        <Field label="Asking rent / month" error={errors.monthlyRent}>
          {(props) => <Input {...props} {...form.field("monthlyRent")} type="number" min={0} step="0.01" />}
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          Create {count || ""} rooms
        </Button>
      </div>
    </form>
  );
}
