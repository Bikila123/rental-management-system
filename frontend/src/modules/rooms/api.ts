"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, data, type Paginated } from "@/lib/api-client";
import type { BusinessCategory, LeaseStatus, RoomStatus, RoomType } from "@/lib/constants";

export interface RoomLeaseSummary {
  id: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  isUpcoming: boolean;
  tenant: { id: string; businessName: string; businessCategory: BusinessCategory };
}

export interface Room {
  id: string;
  buildingId: string;
  buildingName: string;
  roomNumber: string;
  floor: number;
  type: RoomType;
  areaSqm: number | null;
  monthlyRent: number;
  status: RoomStatus;
  description: string | null;
  currentLease: RoomLeaseSummary | null;
}

export interface RoomDetail extends Room {
  openMaintenance: number;
  leaseHistory: {
    id: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    status: LeaseStatus;
    terminatedOn: string | null;
    tenant: { id: string; businessName: string; businessCategory: BusinessCategory };
  }[];
}

export interface RoomQuery {
  buildingId?: string;
  status?: RoomStatus | "";
  type?: RoomType | "";
  floor?: number;
  search?: string;
  page?: number;
  pageSize?: number;
}

export type RoomInput = {
  buildingId: string;
  roomNumber: string;
  floor: number;
  type: RoomType;
  areaSqm?: number | null;
  monthlyRent: number;
  description?: string | null;
};

export type BulkRoomInput = {
  buildingId: string;
  floor: number;
  startNumber: number;
  count: number;
  prefix: string;
  type: RoomType;
  areaSqm?: number | null;
  monthlyRent: number;
};

export type RoomUpdate = Partial<Omit<RoomInput, "buildingId"> & { status: "VACANT" | "MAINTENANCE" }>;

export const roomsApi = {
  list: (query: RoomQuery) => api.get<Paginated<Room>>("/rooms", { ...query }),
  get: (id: string) => data(api.get<{ data: RoomDetail }>(`/rooms/${id}`)),
  create: (input: RoomInput) => data(api.post<{ data: RoomDetail }>("/rooms", input)),
  bulkCreate: (input: BulkRoomInput) => data(api.post<{ data: Room[] }>("/rooms/bulk", input)),
  update: (id: string, input: RoomUpdate) => data(api.patch<{ data: RoomDetail }>(`/rooms/${id}`, input)),
  remove: (id: string) => api.delete(`/rooms/${id}`),
};

export function useRooms(query: RoomQuery, enabled = true) {
  return useQuery({
    queryKey: ["rooms", query],
    queryFn: () => roomsApi.list(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useRoom(id: string | null) {
  return useQuery({ queryKey: ["rooms", id], queryFn: () => roomsApi.get(id!), enabled: Boolean(id) });
}
