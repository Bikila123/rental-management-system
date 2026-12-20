"use client";

import { useState, type ChangeEvent } from "react";

type FormValues = Record<string, string | boolean>;

/** Minimal form state: inputs bind with `field("name")`; values stay strings until submit. */
export function useForm<T extends FormValues>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  return {
    values,
    setValues,
    set: <K extends keyof T>(key: K, value: T[K]) => setValues((current) => ({ ...current, [key]: value })),
    field: <K extends keyof T>(key: K) => ({
      name: String(key),
      value: String(values[key]),
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
        setValues((current) => ({ ...current, [key]: event.target.value })),
    }),
    checkbox: <K extends keyof T>(key: K) => ({
      name: String(key),
      checked: Boolean(values[key]),
      onChange: (event: ChangeEvent<HTMLInputElement>) => setValues((current) => ({ ...current, [key]: event.target.checked })),
    }),
  };
}

export const toNumber = (value: string): number | undefined => (value.trim() === "" ? undefined : Number(value));
export const toNullable = (value: string): string | null => (value.trim() === "" ? null : value.trim());
export const fromValue = (value: number | string | null | undefined): string => (value === null || value === undefined ? "" : String(value));
