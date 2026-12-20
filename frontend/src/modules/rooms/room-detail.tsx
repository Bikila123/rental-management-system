"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useDisclosure } from "@/components/ui/modal";
import { Badge, Card, CardHeader, DescriptionList, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { Table, TBody, Td, Th, THead, LinkRow, RowLink } from "@/components/ui/table";
import { LEASE_STATUSES, ROOM_TYPES } from "@/lib/constants";
import { floorLabel, formatDate, formatMoney, formatNumber } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { usePermissions } from "@/modules/auth/api";
import { NewLeaseModal } from "@/modules/leases/lease-forms";
import { useCurrency } from "@/modules/organization/api";
import { roomsApi, useRoom } from "./api";
import { RoomFormModal } from "./room-forms";
import { CategoryLabel, RoomStatusBadge } from "./room-status";

export function RoomDetail({ id }: { id: string }) {
  const router = useRouter();
  const { data: room, isLoading, error, refetch } = useRoom(id);
  const currency = useCurrency();
  const { canManageProperty } = usePermissions();
  const edit = useDisclosure();
  const lease = useDisclosure();
  const confirmDelete = useDisclosure();
  const toggleMaintenance = useApiMutation(
    () => roomsApi.update(id, { status: room?.status === "MAINTENANCE" ? "VACANT" : "MAINTENANCE" }),
    { success: "Room status updated", toastError: true },
  );
  const remove = useApiMutation(() => roomsApi.remove(id), {
    success: "Room deleted",
    toastError: true,
    onSuccess: () => router.replace("/rooms"),
  });

  if (isLoading) return <PageLoader />;
  if (error || !room) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <>
      <PageHeader
        breadcrumb={
          <Link href={`/buildings/${room.buildingId}`} className="hover:text-slate-700">
            {room.buildingName}
          </Link>
        }
        title={
          <span className="flex items-center gap-3">
            Room {room.roomNumber} <RoomStatusBadge status={room.status} />
          </span>
        }
        description={`${floorLabel(room.floor)} · ${ROOM_TYPES[room.type]}`}
        actions={
          canManageProperty && (
            <>
              {!room.currentLease && (
                <Button
                  variant="secondary"
                  icon={<Wrench className="size-4" />}
                  loading={toggleMaintenance.isPending}
                  onClick={() => toggleMaintenance.mutate()}
                >
                  {room.status === "MAINTENANCE" ? "Mark available" : "Mark under maintenance"}
                </Button>
              )}
              <Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => edit.open()}>
                Edit
              </Button>
              {room.leaseHistory.length === 0 && (
                <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={() => confirmDelete.open()}>
                  Delete
                </Button>
              )}
              {room.status === "VACANT" && <Button onClick={() => lease.open()}>Lease this room</Button>}
            </>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <DescriptionList
            items={[
              { label: "Building", value: room.buildingName },
              { label: "Floor", value: floorLabel(room.floor) },
              { label: "Space type", value: ROOM_TYPES[room.type] },
              { label: "Area", value: room.areaSqm ? `${formatNumber(room.areaSqm, 2)} m²` : "—" },
              { label: "Asking rent", value: `${formatMoney(room.monthlyRent, currency)} / month` },
              {
                label: "Maintenance",
                value: room.openMaintenance ? (
                  <Link href="/maintenance" className="text-brand-600">
                    {room.openMaintenance} open
                  </Link>
                ) : (
                  "None open"
                ),
              },
            ]}
          />
          {room.description && <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-600">{room.description}</p>}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Current occupant" />
          <div className="p-5">
            {room.currentLease ? (
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <Link href={`/tenants/${room.currentLease.tenant.id}`} className="text-lg font-semibold hover:text-brand-600">
                    {room.currentLease.tenant.businessName}
                  </Link>
                  <p className="text-sm text-slate-600">
                    <CategoryLabel category={room.currentLease.tenant.businessCategory} />
                  </p>
                  <p className="mt-2 text-sm text-slate-600">
                    {room.currentLease.isUpcoming ? "Starts" : "Since"} {formatDate(room.currentLease.startDate)} · ends{" "}
                    {formatDate(room.currentLease.endDate)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-semibold">{formatMoney(room.currentLease.monthlyRent, currency)}</p>
                  <p className="text-xs text-slate-500">per month</p>
                  <Link href={`/leases/${room.currentLease.id}`} className="mt-2 inline-block text-sm font-medium text-brand-600">
                    View lease
                  </Link>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                {room.status === "MAINTENANCE" ? "Under maintenance — not available to lease." : "Vacant and available to lease."}
              </p>
            )}
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader title="Lease history" />
        {room.leaseHistory.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-500">This room has never been leased.</p>
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Tenant</Th>
                <Th>Period</Th>
                <Th className="text-right">Rent</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <TBody>
              {room.leaseHistory.map((item) => (
                <LinkRow key={item.id} href={`/leases/${item.id}`}>
                  <Td className="font-medium text-slate-900">
                    <RowLink href={`/leases/${item.id}`}>{item.tenant.businessName}</RowLink>
                  </Td>
                  <Td>
                    {formatDate(item.startDate)} – {formatDate(item.terminatedOn ?? item.endDate)}
                  </Td>
                  <Td className="text-right tabular-nums">{formatMoney(item.monthlyRent, currency)}</Td>
                  <Td>
                    <Badge tone={LEASE_STATUSES[item.status].tone}>{LEASE_STATUSES[item.status].label}</Badge>
                  </Td>
                </LinkRow>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <RoomFormModal open={edit.isOpen} onClose={edit.close} room={room} />
      <NewLeaseModal open={lease.isOpen} onClose={lease.close} room={room} />
      <ConfirmDialog
        open={confirmDelete.isOpen}
        onClose={confirmDelete.close}
        title={`Delete room ${room.roomNumber}?`}
        message="The room will be removed from the building. This cannot be undone."
        confirmLabel="Delete room"
        danger
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
    </>
  );
}
