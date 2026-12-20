"use client";

import Link from "next/link";
import { ArrowRight, Pencil, Wrench } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { DescriptionList, Spinner } from "@/components/ui/primitives";
import { ROOM_TYPES } from "@/lib/constants";
import { floorLabel, formatDate, formatMoney, formatNumber } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { usePermissions } from "@/modules/auth/api";
import { useCurrency } from "@/modules/organization/api";
import { roomsApi, useRoom, type Room } from "./api";
import { CategoryLabel, RoomStatusBadge } from "./room-status";

/** Room summary opened from the floor plan, with the most common actions. */
export function RoomQuickView({
  roomId,
  onClose,
  onLease,
  onEdit,
}: {
  roomId: string | null;
  onClose: () => void;
  onLease: (room: Room) => void;
  onEdit: (room: Room) => void;
}) {
  const { data: room, isLoading } = useRoom(roomId);
  const currency = useCurrency();
  const { canManageProperty } = usePermissions();
  const toggleMaintenance = useApiMutation(
    (target: Room) => roomsApi.update(target.id, { status: target.status === "MAINTENANCE" ? "VACANT" : "MAINTENANCE" }),
    { success: "Room status updated", toastError: true },
  );

  return (
    <Modal open={roomId !== null} onClose={onClose} title={room ? `Room ${room.roomNumber}` : "Room"} description={room?.buildingName}>
      {isLoading || !room ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <RoomStatusBadge status={room.status} />
            {room.openMaintenance > 0 && (
              <span className="text-xs text-slate-500">
                {room.openMaintenance} open maintenance request{room.openMaintenance === 1 ? "" : "s"}
              </span>
            )}
          </div>
          <DescriptionList
            items={[
              { label: "Floor", value: floorLabel(room.floor) },
              { label: "Space type", value: ROOM_TYPES[room.type] },
              { label: "Area", value: room.areaSqm ? `${formatNumber(room.areaSqm, 2)} m²` : "—" },
              { label: "Asking rent", value: `${formatMoney(room.monthlyRent, currency)} / month` },
            ]}
          />

          {room.currentLease ? (
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                {room.currentLease.isUpcoming ? "Reserved for" : "Current tenant"}
              </p>
              <Link href={`/tenants/${room.currentLease.tenant.id}`} className="mt-1 block font-semibold text-slate-900 hover:text-brand-600">
                {room.currentLease.tenant.businessName}
              </Link>
              <CategoryLabel category={room.currentLease.tenant.businessCategory} className="text-sm text-slate-600" />
              <p className="mt-2 text-sm text-slate-600">
                {formatDate(room.currentLease.startDate)} – {formatDate(room.currentLease.endDate)} ·{" "}
                {formatMoney(room.currentLease.monthlyRent, currency)} / month
              </p>
              <Link
                href={`/leases/${room.currentLease.id}`}
                className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700"
              >
                Open lease <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 p-4 text-sm text-slate-600">
              {room.status === "MAINTENANCE" ? "This room is under maintenance and not available to lease." : "This room is available to lease."}
            </div>
          )}

          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            {canManageProperty && room.status === "VACANT" && <Button onClick={() => onLease(room)}>Lease this room</Button>}
            {canManageProperty && (
              <Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => onEdit(room)}>
                Edit
              </Button>
            )}
            {canManageProperty && !room.currentLease && (
              <Button
                variant="secondary"
                icon={<Wrench className="size-4" />}
                loading={toggleMaintenance.isPending}
                onClick={() => toggleMaintenance.mutate(room)}
              >
                {room.status === "MAINTENANCE" ? "Mark available" : "Mark under maintenance"}
              </Button>
            )}
            <LinkButton href={`/rooms/${room.id}`} variant="ghost" className="ml-auto">
              Full details
            </LinkButton>
          </div>
        </div>
      )}
    </Modal>
  );
}
