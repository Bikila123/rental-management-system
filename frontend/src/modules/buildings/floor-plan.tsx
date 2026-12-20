"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { BUSINESS_CATEGORIES, ROOM_STATUSES, type RoomStatus } from "@/lib/constants";
import { floorLabel, floorShort, formatMoneyCompact } from "@/lib/format";
import type { Room } from "@/modules/rooms/api";
import type { Building } from "./api";

const STATUSES: RoomStatus[] = ["OCCUPIED", "RESERVED", "VACANT", "MAINTENANCE"];

function RoomTile({ room, dimmed, currency, onSelect }: { room: Room; dimmed: boolean; currency: string; onSelect: () => void }) {
  const status = ROOM_STATUSES[room.status];
  const tenant = room.currentLease?.tenant;
  const Icon = tenant ? BUSINESS_CATEGORIES[tenant.businessCategory].icon : null;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`Room ${room.roomNumber}, ${status.label}${tenant ? `, ${tenant.businessName}` : ""}`}
      className={cn(
        "group flex h-24 w-36 shrink-0 flex-col rounded-lg border p-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-brand-500",
        status.tile,
        dimmed && "opacity-30",
      )}
    >
      <span className="flex items-center justify-between gap-1">
        <span className="font-semibold text-slate-900">{room.roomNumber}</span>
        <span className="size-2 rounded-full" style={{ backgroundColor: status.color }} aria-hidden />
      </span>
      {tenant && Icon ? (
        <span className="mt-auto min-w-0">
          <span className="flex items-center gap-1 text-xs text-slate-500">
            <Icon className="size-3 shrink-0" aria-hidden />
            {BUSINESS_CATEGORIES[tenant.businessCategory].label}
          </span>
          <span className="block truncate text-sm font-medium text-slate-800">{tenant.businessName}</span>
        </span>
      ) : (
        <span className="mt-auto text-xs text-slate-500">
          {status.label}
          {room.status === "VACANT" && room.monthlyRent > 0 && ` · ${formatMoneyCompact(room.monthlyRent, currency)}/mo`}
        </span>
      )}
    </button>
  );
}

/** The building drawn floor by floor, top floor first, with every numbered room as a tile. */
export function FloorPlan({
  building,
  rooms,
  currency,
  canEdit,
  onSelectRoom,
  onAddRooms,
}: {
  building: Building;
  rooms: Room[];
  currency: string;
  canEdit: boolean;
  onSelectRoom: (room: Room) => void;
  onAddRooms: (floor: number) => void;
}) {
  const [highlight, setHighlight] = useState<RoomStatus | null>(null);
  const floors: number[] = [];
  for (let floor = building.floorsCount - 1; floor >= -building.basementFloors; floor--) floors.push(floor);
  const byFloor = new Map<number, Room[]>();
  for (const room of rooms) byFloor.set(room.floor, [...(byFloor.get(room.floor) ?? []), room]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Highlight rooms by status">
        {STATUSES.map((status) => {
          const count = rooms.filter((room) => room.status === status).length;
          const active = highlight === status;
          return (
            <button
              key={status}
              type="button"
              aria-pressed={active}
              onClick={() => setHighlight(active ? null : status)}
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition",
                active ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
              )}
            >
              <span className="size-2 rounded-full" style={{ backgroundColor: ROOM_STATUSES[status].color }} aria-hidden />
              {ROOM_STATUSES[status].label}
              <span className={active ? "text-slate-300" : "text-slate-400"}>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {floors.map((floor) => {
          const floorRooms = byFloor.get(floor) ?? [];
          const occupied = floorRooms.filter((room) => room.status === "OCCUPIED").length;
          return (
            <section key={floor} className="flex gap-4 p-4" aria-label={floorLabel(floor)}>
              <div className="w-20 shrink-0 pt-1">
                <div className="flex size-10 items-center justify-center rounded-lg bg-slate-900 text-sm font-semibold text-white">
                  {floorShort(floor)}
                </div>
                <p className="mt-1.5 text-xs text-slate-500">{floorLabel(floor)}</p>
                {floorRooms.length > 0 && (
                  <p className="text-xs text-slate-400">
                    {occupied}/{floorRooms.length} let
                  </p>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-wrap gap-2">
                {floorRooms.map((room) => (
                  <RoomTile
                    key={room.id}
                    room={room}
                    currency={currency}
                    dimmed={highlight !== null && room.status !== highlight}
                    onSelect={() => onSelectRoom(room)}
                  />
                ))}
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => onAddRooms(floor)}
                    className="flex h-24 w-36 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-500 hover:border-brand-500 hover:text-brand-600"
                  >
                    <Plus className="size-4" aria-hidden />
                    Add rooms
                  </button>
                )}
                {!canEdit && floorRooms.length === 0 && <p className="self-center text-sm text-slate-400">No rooms on this floor</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
