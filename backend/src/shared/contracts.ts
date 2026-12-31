import { z } from 'zod';

export const INITIAL_CATEGORIES = ['doctor', 'pharmacy', 'laboratory', 'ambulance'] as const;
export type InitialCategory = (typeof INITIAL_CATEGORIES)[number];

export const ALL_SERVICE_CATEGORIES = [
  'doctor',
  'pharmacy',
  'laboratory',
  'ambulance',
  'wholesale',
  'radiology',
  'blood',
  'ivf',
  'oxygen',
  'nursing',
  'rehab',
  'hospital',
  'mediclaim',
  'equipment',
  'hearse',
  'therapies',
  'other',
] as const;
export type ServiceCategory = (typeof ALL_SERVICE_CATEGORIES)[number];

const CATEGORY_ALIASES: Record<string, ServiceCategory> = {
  wholesale_pharmacy: 'wholesale',
  blood_bank: 'blood',
};

export function normalizeServiceCategory(raw: string): ServiceCategory | null {
  const key = raw.trim().toLowerCase();
  const mapped = CATEGORY_ALIASES[key] ?? key;
  return (ALL_SERVICE_CATEGORIES as readonly string[]).includes(mapped) ? (mapped as ServiceCategory) : null;
}

export const ACTOR_CONTEXTS = ['patient', 'partner', 'rider', 'admin'] as const;
export type ActorContext = (typeof ACTOR_CONTEXTS)[number];

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a 24-character hex identifier');

export const isoDateTimeSchema = z.iso.datetime({ offset: true });

export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be a YYYY-MM-DD date');

export const currencySchema = z.literal('INR');

export const nonNegativeMinorSchema = z
  .number()
  .int('Amount must be an integer in minor units')
  .min(0)
  .max(Number.MAX_SAFE_INTEGER);

export const signedMinorSchema = z
  .number()
  .int('Amount must be an integer in minor units')
  .min(-Number.MAX_SAFE_INTEGER)
  .max(Number.MAX_SAFE_INTEGER);

export const moneySchema = z.object({
  amountMinor: nonNegativeMinorSchema,
  currency: currencySchema,
});
export type Money = z.infer<typeof moneySchema>;

export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).max(200).optional(),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export type CursorPage<T> = {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
};

export function buildCursorPage<T>(
  rows: T[],
  limit: number,
  getCursor: (item: T) => string,
): CursorPage<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  return {
    items,
    nextCursor: hasMore && last !== undefined ? getCursor(last) : null,
    hasMore,
  };
}
