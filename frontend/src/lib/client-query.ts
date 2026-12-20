"use client";

import { useQuery, type UseQueryOptions, type UseQueryResult } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import type { ApiError } from "./api-client";

const noopSubscribe = () => () => {};

/** False while React hydrates server HTML, true for every render after (and for client-side mounts). */
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/**
 * A query whose data the server never has (it lives behind the auth cookie on the API).
 * Pages behind a Suspense boundary hydrate after the app shell, when such a query may
 * already have resolved; reporting it as pending during hydration keeps the first client
 * render identical to the server HTML, and React re-renders with the data right after.
 */
export function useClientQuery<T>(options: UseQueryOptions<T, ApiError>): UseQueryResult<T, ApiError> {
  const query = useQuery(options);
  const hydrated = useHydrated();
  if (hydrated) return query;
  return {
    ...query,
    data: undefined,
    error: null,
    status: "pending",
    isPending: true,
    isLoading: true,
    isSuccess: false,
    isError: false,
  } as UseQueryResult<T, ApiError>;
}
