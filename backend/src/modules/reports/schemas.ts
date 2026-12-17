import { z } from "zod";
import {
  cleaningStatusSchema,
  frequencySchema,
  isoDateSchema,
  personRefSchema,
  roomRefSchema,
  timeOfDaySchema,
  uuidSchema,
} from "../../schemas/common.js";

const windowSchema = z.object({ start: timeOfDaySchema, end: timeOfDaySchema });

const dateRangeQuery = z.object({
  /** Local dates, inclusive. Default: the last 7 days including today. */
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
});

const fromBeforeTo = <T extends { from?: string | undefined; to?: string | undefined }>(query: T): boolean =>
  query.from === undefined || query.to === undefined || query.from <= query.to;

// ---------------------------------------------------------------------------
// GET /reports/today: dashboard KPIs
// ---------------------------------------------------------------------------
export const todayResponseSchema = z.object({
  date: isoDateSchema,
  timezone: z.string(),
  cleanings: z.object({
    expected: z.number().int(),
    done: z.number().int(),
    due: z.number().int(),
    upcoming: z.number().int(),
    overdue: z.number().int(),
  }),
  /** All QR scans recorded today, including extra scans outside a window. */
  scansToday: z.number().int(),
  missedLast7Days: z.number().int(),
  overdueNow: z.array(
    z.object({
      scheduleId: uuidSchema,
      room: roomRefSchema,
      assignee: personRefSchema,
      window: windowSchema,
    }),
  ),
  staffOnDuty: z.array(
    personRefSchema.extend({
      assigned: z.number().int(),
      done: z.number().int(),
      due: z.number().int(),
      overdue: z.number().int(),
      /** At least one of their windows is open right now. */
      activeNow: z.boolean(),
    }),
  ),
});

// ---------------------------------------------------------------------------
// GET /reports/overdue
// ---------------------------------------------------------------------------
export const overdueQuerySchema = dateRangeQuery.refine(fromBeforeTo, {
  message: "`from` must be on or before `to`",
  path: ["from"],
});

export const overdueResponseSchema = z.object({
  from: isoDateSchema,
  to: isoDateSchema,
  timezone: z.string(),
  total: z.number().int(),
  schedules: z.array(
    z.object({
      scheduleId: uuidSchema,
      room: roomRefSchema,
      assignee: personRefSchema,
      frequency: frequencySchema,
      window: windowSchema,
      occurrences: z.array(
        z.object({
          date: isoDateSchema,
          status: cleaningStatusSchema,
          windowStartsAt: z.iso.datetime(),
          windowEndsAt: z.iso.datetime(),
        }),
      ),
    }),
  ),
});

// ---------------------------------------------------------------------------
// GET /reports/proof
// ---------------------------------------------------------------------------
export const proofQuerySchema = dateRangeQuery
  .extend({
    roomId: uuidSchema,
    format: z.enum(["csv", "pdf"]).default("pdf"),
  })
  .refine(fromBeforeTo, { message: "`from` must be on or before `to`", path: ["from"] });
export type ProofQuery = z.infer<typeof proofQuerySchema>;
