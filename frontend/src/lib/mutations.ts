"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError } from "./api-client";

interface Options<TResult> {
  /** Toast shown on success. */
  success?: string | ((result: TResult) => string);
  /** Show a toast on failure (for actions without an inline error area). */
  toastError?: boolean;
  onSuccess?: (result: TResult) => void;
}

/**
 * Mutation that refreshes every cached query on success: leasing a room changes
 * rooms, buildings, tenants and the dashboard at once, so broad invalidation
 * keeps every screen consistent.
 */
export function useApiMutation<TInput = void, TResult = unknown>(
  mutationFn: (input: TInput) => Promise<TResult>,
  options: Options<TResult> = {},
) {
  const queryClient = useQueryClient();
  return useMutation<TResult, ApiError, TInput>({
    mutationFn,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries();
      if (options.success) toast.success(typeof options.success === "function" ? options.success(result) : options.success);
      options.onSuccess?.(result);
    },
    onError: (error) => {
      if (options.toastError) toast.error(error.message);
    },
  });
}
