"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Pencil, Plus, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { Modal, useDisclosure } from "@/components/ui/modal";
import { Badge, Card, EmptyState, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { SearchInput } from "@/components/ui/search-input";
import { Pagination, Table, TBody, Td, Th, THead } from "@/components/ui/table";
import {
  MAINTENANCE_CATEGORIES,
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_STATUSES,
  options,
  type MaintenanceCategory,
  type MaintenancePriority,
  type MaintenanceStatus,
} from "@/lib/constants";
import { formatDate, formatMoney } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { fromValue, toNullable, toNumber, useForm } from "@/lib/use-form";
import { usePermissions } from "@/modules/auth/api";
import { useBuildingOptions } from "@/modules/buildings/api";
import { useCurrency } from "@/modules/organization/api";
import { useRooms } from "@/modules/rooms/api";
import { useTenantOptions } from "@/modules/tenants/api";
import { maintenanceApi, useMaintenance, type MaintenanceInput, type MaintenanceRequest, type MaintenanceUpdate } from "./api";

export function MaintenancePage() {
  const currency = useCurrency();
  const { canManageProperty } = usePermissions();
  const buildingOptions = useBuildingOptions();
  const [filters, setFilters] = useState({
    status: "ACTIVE" as MaintenanceStatus | "ACTIVE" | "",
    priority: "" as MaintenancePriority | "",
    buildingId: "",
    search: "",
    page: 1,
  });
  const { data, isLoading, error, refetch } = useMaintenance({ ...filters, pageSize: 25 });
  const form = useDisclosure<{ request?: MaintenanceRequest }>();
  const changeStatus = useApiMutation(
    ({ id, status }: { id: string; status: MaintenanceStatus }) => maintenanceApi.update(id, { status }),
    { success: "Status updated", toastError: true },
  );
  const update = (changes: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...changes }));

  return (
    <>
      <PageHeader
        title="Maintenance"
        description="Repairs and service requests across your buildings."
        actions={
          canManageProperty && (
            <Button icon={<Plus className="size-4" />} onClick={() => form.open({})}>
              New request
            </Button>
          )
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput value={filters.search} onChange={(search) => update({ search })} placeholder="Title or room" />
        <Select
          value={filters.status}
          onChange={(event) => update({ status: event.target.value as MaintenanceStatus })}
          options={[{ value: "ACTIVE", label: "Open & in progress" }, ...options(MAINTENANCE_STATUSES)]}
          placeholder="Any status"
        />
        <Select value={filters.priority} onChange={(event) => update({ priority: event.target.value as MaintenancePriority })} options={options(MAINTENANCE_PRIORITIES)} placeholder="Any priority" />
        <Select value={filters.buildingId} onChange={(event) => update({ buildingId: event.target.value })} options={buildingOptions} placeholder="All buildings" />
      </div>

      <Card>
        {isLoading ? (
          <PageLoader />
        ) : error ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => refetch()} />
          </div>
        ) : !data?.data.length ? (
          <EmptyState icon={<Wrench className="size-6" />} title="No maintenance requests" description="Nothing needs attention right now." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th>Request</Th>
                  <Th>Location</Th>
                  <Th>Priority</Th>
                  <Th>Reported</Th>
                  <Th className="text-right">Cost</Th>
                  <Th>Status</Th>
                  {canManageProperty && <Th />}
                </tr>
              </THead>
              <TBody>
                {data.data.map((request) => (
                  <tr key={request.id}>
                    <Td className="max-w-xs whitespace-normal">
                      <p className="font-medium text-slate-900">{request.title}</p>
                      <p className="text-xs text-slate-500">{MAINTENANCE_CATEGORIES[request.category]}</p>
                    </Td>
                    <Td>
                      <p>{request.building.name}</p>
                      <p className="text-xs text-slate-500">
                        {request.roomId ? (
                          <Link href={`/rooms/${request.roomId}`} className="hover:text-brand-600">
                            Room {request.roomNumber}
                          </Link>
                        ) : (
                          "Common area"
                        )}
                        {request.tenantName && ` · ${request.tenantName}`}
                      </p>
                    </Td>
                    <Td>
                      <Badge tone={MAINTENANCE_PRIORITIES[request.priority].tone}>{MAINTENANCE_PRIORITIES[request.priority].label}</Badge>
                    </Td>
                    <Td>{formatDate(request.createdAt)}</Td>
                    <Td className="text-right tabular-nums">{request.cost !== null ? formatMoney(request.cost, currency) : "—"}</Td>
                    <Td>
                      {canManageProperty ? (
                        <Select
                          aria-label="Status"
                          value={request.status}
                          onChange={(event) => changeStatus.mutate({ id: request.id, status: event.target.value as MaintenanceStatus })}
                          options={options(MAINTENANCE_STATUSES)}
                          size="compact"
                        />
                      ) : (
                        <Badge tone={MAINTENANCE_STATUSES[request.status].tone}>{MAINTENANCE_STATUSES[request.status].label}</Badge>
                      )}
                    </Td>
                    {canManageProperty && (
                      <Td className="w-10 px-2">
                        <button
                          type="button"
                          onClick={() => form.open({ request })}
                          className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          aria-label="Edit request"
                        >
                          <Pencil className="size-4" />
                        </button>
                      </Td>
                    )}
                  </tr>
                ))}
              </TBody>
            </Table>
            <Pagination meta={data.meta} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} />
          </>
        )}
      </Card>

      <Modal open={form.isOpen} onClose={form.close} title={form.value?.request ? "Edit request" : "New maintenance request"} size="lg">
        <MaintenanceForm request={form.value?.request} onDone={form.close} />
      </Modal>
    </>
  );
}

function MaintenanceForm({ request, onDone }: { request?: MaintenanceRequest; onDone: () => void }) {
  const form = useForm({
    buildingId: request?.building.id ?? "",
    roomId: fromValue(request?.roomId),
    tenantId: fromValue(request?.tenantId),
    title: fromValue(request?.title),
    description: fromValue(request?.description),
    category: (request?.category ?? "OTHER") as string,
    priority: (request?.priority ?? "MEDIUM") as string,
    status: (request?.status ?? "OPEN") as string,
    cost: fromValue(request?.cost),
  });
  const buildingOptions = useBuildingOptions();
  const tenantOptions = useTenantOptions();
  const rooms = useRooms({ buildingId: form.values.buildingId, pageSize: 500 }, Boolean(form.values.buildingId));
  const roomOptions = (rooms.data?.data ?? []).map((room) => ({
    value: room.id,
    label: `${room.roomNumber}${room.currentLease ? ` · ${room.currentLease.tenant.businessName}` : ""}`,
  }));
  const mutation = useApiMutation(
    (input: MaintenanceInput & MaintenanceUpdate) => {
      if (!request) return maintenanceApi.create(input);
      const { title, description, category, priority, status, cost } = input;
      return maintenanceApi.update(request.id, { title, description, category, priority, status, cost });
    },
    { success: request ? "Request updated" : "Request created", onSuccess: onDone },
  );
  const errors = mutation.error?.fieldErrors ?? {};

  function selectRoom(roomId: string) {
    const room = rooms.data?.data.find((item) => item.id === roomId);
    form.setValues((current) => ({ ...current, roomId, tenantId: room?.currentLease?.tenant.id ?? current.tenantId }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const { values } = form;
    mutation.mutate({
      buildingId: values.buildingId,
      roomId: values.roomId || null,
      tenantId: values.tenantId || null,
      title: values.title.trim(),
      description: toNullable(values.description),
      category: values.category as MaintenanceCategory,
      priority: values.priority as MaintenancePriority,
      status: values.status as MaintenanceStatus,
      cost: toNumber(values.cost) ?? null,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={mutation.error && !Object.keys(errors).length ? mutation.error.message : null} />
      <Field label="Title" required error={errors.title}>
        {(props) => <Input {...props} {...form.field("title")} required placeholder="e.g. Leaking pipe in the restroom" />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Building" required error={errors.buildingId}>
          {(props) => (
            <Select
              {...props}
              value={form.values.buildingId}
              onChange={(event) => form.setValues((current) => ({ ...current, buildingId: event.target.value, roomId: "" }))}
              required
              disabled={Boolean(request)}
              options={buildingOptions}
              placeholder="Select a building"
            />
          )}
        </Field>
        <Field label="Room" error={errors.roomId}>
          {(props) => (
            <Select
              {...props}
              value={form.values.roomId}
              onChange={(event) => selectRoom(event.target.value)}
              disabled={!form.values.buildingId || Boolean(request)}
              options={roomOptions}
              placeholder="Common area"
            />
          )}
        </Field>
        <Field label="Reported by tenant" error={errors.tenantId}>
          {(props) => <Select {...props} {...form.field("tenantId")} disabled={Boolean(request)} options={tenantOptions} placeholder="—" />}
        </Field>
        <Field label="Category" error={errors.category}>
          {(props) => <Select {...props} {...form.field("category")} options={options(MAINTENANCE_CATEGORIES)} />}
        </Field>
        <Field label="Priority" error={errors.priority}>
          {(props) => <Select {...props} {...form.field("priority")} options={options(MAINTENANCE_PRIORITIES)} />}
        </Field>
        {request && (
          <Field label="Status" error={errors.status}>
            {(props) => <Select {...props} {...form.field("status")} options={options(MAINTENANCE_STATUSES)} />}
          </Field>
        )}
        {request && (
          <Field label="Cost" error={errors.cost}>
            {(props) => <Input {...props} {...form.field("cost")} type="number" min={0} step="0.01" />}
          </Field>
        )}
      </div>
      <Field label="Description" error={errors.description}>
        {(props) => <Textarea {...props} {...form.field("description")} rows={3} />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={mutation.isPending}>
          {request ? "Save changes" : "Create request"}
        </Button>
      </div>
    </form>
  );
}
