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

// ---------------------------------------------------------------------------
// Staff: GET /rooms/my
// ---------------------------------------------------------------------------
export const myRoomsQuerySchema = z.object({
  /** Local date to show; defaults to today in the app's time zone. */
  date: isoDateSchema.optional(),
});

export const myRoomSchema = z.object({
  scheduleId: uuidSchema,
  room: roomRefSchema,
  window: z.object({ start: timeOfDaySchema, end: timeOfDaySchema }),
  windowStartsAt: z.iso.datetime(),
  windowEndsAt: z.iso.datetime(),
  status: cleaningStatusSchema,
  scan: z.object({ id: uuidSchema, scannedAt: z.iso.datetime() }).nullable(),
});

export const myRoomsResponseSchema = z.object({
  date: isoDateSchema,
  timezone: z.string(),
  summary: z.object({
    total: z.number().int(),
    done: z.number().int(),
    upcoming: z.number().int(),
    due: z.number().int(),
    overdue: z.number().int(),
    missed: z.number().int(),
  }),
  items: z.array(myRoomSchema),
});

// ---------------------------------------------------------------------------
// Admin: rooms with QR tokens and schedules
// ---------------------------------------------------------------------------
export const scheduleSchema = z.object({
  id: uuidSchema,
  roomId: uuidSchema,
  assignee: personRefSchema,
  frequency: frequencySchema,
  weekday: z.number().int().nullable(),
  windowStart: timeOfDaySchema,
  windowEnd: timeOfDaySchema,
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type ScheduleDto = z.infer<typeof scheduleSchema>;

export const adminRoomSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  floor: z.number().int(),
  qrToken: z.string(),
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  schedules: z.array(scheduleSchema),
});
export type AdminRoomDto = z.infer<typeof adminRoomSchema>;

export const listRoomsQuerySchema = z.object({
  includeInactive: z.stringbool().default(true),
});

const roomNameSchema = z.string().trim().min(1, "Room name is required").max(100);
const floorSchema = z.number().int().min(-5).max(200);

export const createRoomBodySchema = z.object({
  name: roomNameSchema,
  floor: floorSchema,
});

export const updateRoomBodySchema = z
  .object({
    name: roomNameSchema.optional(),
    floor: floorSchema.optional(),
    isActive: z.boolean().optional(),
    /** Issue a new QR token; the old printed code stops working immediately. */
    regenerateQrToken: z.literal(true).optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Provide at least one field to update");
export type UpdateRoomInput = z.infer<typeof updateRoomBodySchema>;
