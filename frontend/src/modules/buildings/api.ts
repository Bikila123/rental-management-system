"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, data, type Paginated } from "@/lib/api-client";

export interface BuildingStats {
  totalRooms: number;
  occupied: number;
  vacant: number;
  reserved: number;
  maintenance: number;
  totalAreaSqm: number;
  monthlyRentRoll: number;
  occupancyRate: number;
}

export interface Building {
  id: string;
  name: string;
  code: string | null;
  address: string | null;
  city: string | null;
  floorsCount: number;
  basementFloors: number;
  description: string | null;
  createdAt: string;
  stats: BuildingStats;
}

export type BuildingInput = Pick<Building, "name" | "floorsCount" | "basementFloors"> &
  Partial<Pick<Building, "code" | "address" | "city" | "description">>;

export const buildingsApi = {
  list: (query: { search?: string; page?: number; pageSize?: number }) => api.get<Paginated<Building>>("/buildings", query),
  get: (id: string) => data(api.get<{ data: Building }>(`/buildings/${id}`)),
  create: (input: BuildingInput) => data(api.post<{ data: Building }>("/buildings", input)),
  update: (id: string, input: Partial<BuildingInput>) => data(api.patch<{ data: Building }>(`/buildings/${id}`, input)),
  remove: (id: string) => api.delete(`/buildings/${id}`),
};

export function useBuildings(query: { search?: string; page?: number; pageSize?: number } = {}) {
  return useQuery({
    queryKey: ["buildings", query],
    queryFn: () => buildingsApi.list(query),
    placeholderData: keepPreviousData,
  });
}

export function useBuilding(id: string) {
  return useQuery({ queryKey: ["buildings", id], queryFn: () => buildingsApi.get(id) });
}

/** All buildings, for select inputs. */
export function useBuildingOptions() {
  const query = useBuildings({ pageSize: 200 });
  return (query.data?.data ?? []).map((building) => ({ value: building.id, label: building.name }));
}
