import { z } from "zod";

export const uuidSchema = z.uuid();

export const idParamsSchema = z.object({ id: uuidSchema });

/** Local calendar date, e.g. "2026-12-17". */
export const isoDateSchema = z.iso.date();

/** Local wall-clock time, e.g. "07:30". */
export const timeOfDaySchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM, e.g. 07:30");

export const errorResponseSchema = z.object({
  statusCode: z.number().int(),
  error: z.string(),
  message: z.string(),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export function paginatedSchema<T extends z.ZodType>(item: T) {
  return z.object({
    items: z.array(item),
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
    totalPages: z.number().int(),
  });
}

export const roleSchema = z.enum(["staff", "admin"]);
export type Role = z.infer<typeof roleSchema>;

export const frequencySchema = z.enum(["daily", "weekdays", "weekly"]);

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export const weekdaySchema = z.number().int().min(1).max(7);

/** The fixed set of checklist items the mobile app offers after a scan. */
export const CHECKLIST_ITEMS = [
  "floors_mopped",
  "surfaces_wiped",
  "bins_emptied",
  "supplies_restocked",
  "glass_cleaned",
] as const;

export const checklistSchema = z
  .array(z.enum(CHECKLIST_ITEMS))
  .max(CHECKLIST_ITEMS.length)
  .refine((items) => new Set(items).size === items.length, "Checklist items must be unique");

/**
 * Status of one expected cleaning:
 * done · upcoming (window not open yet) · due (window open) ·
 * overdue (closed today, not cleaned) · missed (closed on an earlier day, not cleaned)
 */
export const cleaningStatusSchema = z.enum(["done", "upcoming", "due", "overdue", "missed"]);
export type CleaningStatus = z.infer<typeof cleaningStatusSchema>;

export const roomRefSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  floor: z.number().int(),
});

export const personRefSchema = z.object({
  id: uuidSchema,
  name: z.string(),
});

/** Shared error responses, spread into route schemas. */
export const authErrorResponses = {
  401: errorResponseSchema,
  403: errorResponseSchema,
} as const;
