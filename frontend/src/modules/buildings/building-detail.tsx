"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Layers, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useDisclosure } from "@/components/ui/modal";
import { Card, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { formatMoney, formatNumber } from "@/lib/format";
import { useApiMutation } from "@/lib/mutations";
import { usePermissions } from "@/modules/auth/api";
import { NewLeaseModal } from "@/modules/leases/lease-forms";
import { useCurrency } from "@/modules/organization/api";
import { useRooms, type Room } from "@/modules/rooms/api";
import { BulkRoomsModal, RoomFormModal } from "@/modules/rooms/room-forms";
import { RoomQuickView } from "@/modules/rooms/room-quick-view";
import { buildingsApi, useBuilding } from "./api";
import { BuildingFormModal } from "./building-form";
import { FloorPlan } from "./floor-plan";

export function BuildingDetail({ id }: { id: string }) {
  const router = useRouter();
  const { data: building, isLoading, error, refetch } = useBuilding(id);
  const rooms = useRooms({ buildingId: id, pageSize: 500 });
  const currency = useCurrency();
  const { canManageProperty, isAdmin } = usePermissions();

  const editBuilding = useDisclosure();
  const confirmDelete = useDisclosure();
  const addRoom = useDisclosure<{ floor?: number }>();
  const bulkAdd = useDisclosure<{ floor?: number }>();
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const leaseRoom = useDisclosure<Room>();
  const editRoom = useDisclosure<Room>();

  const remove = useApiMutation(() => buildingsApi.remove(id), {
    success: "Building deleted",
    toastError: true,
    onSuccess: () => router.replace("/buildings"),
  });

  if (isLoading) return <PageLoader />;
  if (error || !building) return <ErrorState error={error} onRetry={() => refetch()} />;
  const { stats } = building;

  return (
    <>
      <PageHeader
        breadcrumb={
          <Link href="/buildings" className="hover:text-slate-700">
            Buildings
          </Link>
        }
        title={building.name}
        description={
          <span className="flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden />
            {[building.address, building.city].filter(Boolean).join(", ") || "No address"}
          </span>
        }
        actions={
          canManageProperty && (
            <>
              <Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => editBuilding.open()}>
                Edit
              </Button>
              {isAdmin && (
                <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={() => confirmDelete.open()}>
                  Delete
                </Button>
              )}
              <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => addRoom.open({})}>
                Add room
              </Button>
              <Button icon={<Layers className="size-4" />} onClick={() => bulkAdd.open({})}>
                Add rooms in bulk
              </Button>
            </>
          )
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-5">
        {[
          { label: "Rooms", value: formatNumber(stats.totalRooms) },
          { label: "Occupancy", value: `${formatNumber(stats.occupancyRate, 1)}%` },
          { label: "Vacant", value: formatNumber(stats.vacant) },
          { label: "Lettable area", value: `${formatNumber(stats.totalAreaSqm)} m²` },
          { label: "Monthly rent roll", value: formatMoney(stats.monthlyRentRoll, currency) },
        ].map((item) => (
          <Card key={item.label} className="p-4">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="mt-1 text-lg font-semibold">{item.value}</p>
          </Card>
        ))}
      </div>

      {building.description && <p className="mb-6 max-w-3xl text-sm text-slate-600">{building.description}</p>}

      {rooms.isLoading ? (
        <PageLoader />
      ) : (
        <FloorPlan
          building={building}
          rooms={rooms.data?.data ?? []}
          currency={currency}
          canEdit={canManageProperty}
          onSelectRoom={(room) => setSelectedRoomId(room.id)}
          onAddRooms={(floor) => bulkAdd.open({ floor })}
        />
      )}

      <RoomQuickView
        roomId={selectedRoomId}
        onClose={() => setSelectedRoomId(null)}
        onLease={(room) => {
          setSelectedRoomId(null);
          leaseRoom.open(room);
        }}
        onEdit={(room) => {
          setSelectedRoomId(null);
          editRoom.open(room);
        }}
      />
      <BuildingFormModal open={editBuilding.isOpen} onClose={editBuilding.close} building={building} />
      <RoomFormModal open={addRoom.isOpen} onClose={addRoom.close} buildingId={id} floor={addRoom.value?.floor} />
      <BulkRoomsModal open={bulkAdd.isOpen} onClose={bulkAdd.close} buildingId={id} floor={bulkAdd.value?.floor} />
      <RoomFormModal open={editRoom.isOpen} onClose={editRoom.close} room={editRoom.value ?? undefined} />
      <NewLeaseModal open={leaseRoom.isOpen} onClose={leaseRoom.close} room={leaseRoom.value ?? undefined} />
      <ConfirmDialog
        open={confirmDelete.isOpen}
        onClose={confirmDelete.close}
        title="Delete building?"
        message={`This permanently deletes ${building.name} and its ${stats.totalRooms} rooms. Buildings with lease history cannot be deleted.`}
        confirmLabel="Delete building"
        danger
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
    </>
  );
}
