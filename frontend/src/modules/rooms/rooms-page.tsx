"use client";

import { useState } from "react";
import { DoorOpen, Layers, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { useDisclosure } from "@/components/ui/modal";
import { Card, EmptyState, ErrorState, PageHeader, PageLoader } from "@/components/ui/primitives";
import { SearchInput } from "@/components/ui/search-input";
import { Pagination, Table, TBody, Td, Th, THead, LinkRow, RowLink } from "@/components/ui/table";
import { options, ROOM_STATUSES, ROOM_TYPES, type RoomStatus, type RoomType } from "@/lib/constants";
import { floorShort, formatDate, formatMoney, formatNumber } from "@/lib/format";
import { usePermissions } from "@/modules/auth/api";
import { useBuildingOptions } from "@/modules/buildings/api";
import { useCurrency } from "@/modules/organization/api";
import { useRooms } from "./api";
import { BulkRoomsModal, RoomFormModal } from "./room-forms";
import { CategoryLabel, RoomStatusBadge } from "./room-status";

export function RoomsPage({ initialStatus }: { initialStatus?: RoomStatus }) {
  const currency = useCurrency();
  const { canManageProperty } = usePermissions();
  const buildingOptions = useBuildingOptions();
  const [filters, setFilters] = useState({
    search: "",
    buildingId: "",
    status: (initialStatus ?? "") as RoomStatus | "",
    type: "" as RoomType | "",
    page: 1,
  });
  const { data, isLoading, error, refetch } = useRooms({ ...filters, pageSize: 25 });
  const addRoom = useDisclosure();
  const bulkAdd = useDisclosure();
  const update = (changes: Partial<typeof filters>) => setFilters((current) => ({ ...current, page: 1, ...changes }));

  return (
    <>
      <PageHeader
        title="Rooms"
        description="Every numbered room across your buildings."
        actions={
          canManageProperty && (
            <>
              <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => addRoom.open()}>
                Add room
              </Button>
              <Button icon={<Layers className="size-4" />} onClick={() => bulkAdd.open()}>
                Add rooms in bulk
              </Button>
            </>
          )
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput value={filters.search} onChange={(search) => update({ search })} placeholder="Room number or tenant" />
        <Select value={filters.buildingId} onChange={(event) => update({ buildingId: event.target.value })} options={buildingOptions} placeholder="All buildings" />
        <Select
          value={filters.status}
          onChange={(event) => update({ status: event.target.value as RoomStatus })}
          options={options(ROOM_STATUSES)}
          placeholder="Any status"
        />
        <Select value={filters.type} onChange={(event) => update({ type: event.target.value as RoomType })} options={options(ROOM_TYPES)} placeholder="Any type" />
      </div>

      <Card>
        {isLoading ? (
          <PageLoader />
        ) : error ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => refetch()} />
          </div>
        ) : !data?.data.length ? (
          <EmptyState icon={<DoorOpen className="size-6" />} title="No rooms found" description="Adjust the filters or add rooms to a building." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th>Room</Th>
                  <Th>Building</Th>
                  <Th>Floor</Th>
                  <Th>Type</Th>
                  <Th className="text-right">Area</Th>
                  <Th>Status</Th>
                  <Th>Tenant</Th>
                  <Th className="text-right">Rent / month</Th>
                </tr>
              </THead>
              <TBody>
                {data.data.map((room) => (
                  <LinkRow key={room.id} href={`/rooms/${room.id}`}>
                    <Td className="font-semibold text-slate-900">
                      <RowLink href={`/rooms/${room.id}`}>{room.roomNumber}</RowLink>
                    </Td>
                    <Td>{room.buildingName}</Td>
                    <Td>{floorShort(room.floor)}</Td>
                    <Td>{ROOM_TYPES[room.type]}</Td>
                    <Td className="text-right tabular-nums">{room.areaSqm ? `${formatNumber(room.areaSqm)} m²` : "—"}</Td>
                    <Td>
                      <RoomStatusBadge status={room.status} />
                    </Td>
                    <Td>
                      {room.currentLease ? (
                        <div>
                          <p className="font-medium text-slate-900">{room.currentLease.tenant.businessName}</p>
                          <p className="text-xs text-slate-500">
                            <CategoryLabel category={room.currentLease.tenant.businessCategory} /> · until {formatDate(room.currentLease.endDate)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </Td>
                    <Td className="text-right tabular-nums">
                      {formatMoney(room.currentLease?.monthlyRent ?? room.monthlyRent, currency)}
                      {!room.currentLease && <p className="text-xs text-slate-400">asking</p>}
                    </Td>
                  </LinkRow>
                ))}
              </TBody>
            </Table>
            <Pagination meta={data.meta} onPageChange={(page) => setFilters((current) => ({ ...current, page }))} />
          </>
        )}
      </Card>

      <RoomFormModal open={addRoom.isOpen} onClose={addRoom.close} />
      <BulkRoomsModal open={bulkAdd.isOpen} onClose={bulkAdd.close} />
    </>
  );
}
