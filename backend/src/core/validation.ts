import { z } from 'zod';

/** Calendar date in YYYY-MM-DD form. */
export const isoDate = z.iso.date();

/** Non-negative amount rounded to cents. */
export const amount = z.coerce
  .number()
  .min(0)
  .max(10_000_000_000)
  .transform((value) => Math.round(value * 100) / 100);

/** Strictly positive amount rounded to cents. */
export const positiveAmount = amount.refine((value) => value > 0, 'Must be greater than 0');

/** Optional free text: empty strings become null. */
export const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === '' ? null : value))
    .nullish();

export const optionalEmail = z
  .union([z.literal(''), z.email().max(254)])
  .transform((value) => (value === '' ? null : value.toLowerCase()))
  .nullish();

export const idParams = z.object({ id: z.uuid() });

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(20),
  search: z.string().trim().max(100).optional(),
});

export type PaginationQuery = z.infer<typeof paginationQuery>;
