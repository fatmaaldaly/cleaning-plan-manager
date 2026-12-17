import { z } from "zod";

/** Response shapes of the backend API (see backend/src/modules/*\/schemas.ts). */

export const roleSchema = z.enum(["staff", "admin"]);

export const profileSchema = z.object({
  id: z.string(),
  email: z.string().nullable(),
  name: z.string(),
  role: roleSchema,
});
export type Profile = z.infer<typeof profileSchema>;

export const sessionSchema = z.object({
  accessToken: z.string(),
  tokenType: z.literal("bearer"),
  expiresAt: z.number(),
});

export const loginResponseSchema = z.object({ session: sessionSchema, user: profileSchema });
export type LoginResponse = z.infer<typeof loginResponseSchema>;

export const messageResponseSchema = z.object({ message: z.string() });

export const cleaningStatusSchema = z.enum(["done", "upcoming", "due", "overdue", "missed"]);
export type CleaningStatus = z.infer<typeof cleaningStatusSchema>;

export const frequencySchema = z.enum(["daily", "weekdays", "weekly"]);
export type Frequency = z.infer<typeof frequencySchema>;

export const roomRefSchema = z.object({ id: z.string(), name: z.string(), floor: z.number() });
export type RoomRef = z.infer<typeof roomRefSchema>;

export const personRefSchema = z.object({ id: z.string(), name: z.string() });
export type PersonRef = z.infer<typeof personRefSchema>;

const windowSchema = z.object({ start: z.string(), end: z.string() });

// Rooms and schedules ------------------------------------------------------

export const scheduleSchema = z.object({
  id: z.string(),
  roomId: z.string(),
  assignee: personRefSchema,
  frequency: frequencySchema,
  weekday: z.number().nullable(),
  windowStart: z.string(),
  windowEnd: z.string(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Schedule = z.infer<typeof scheduleSchema>;

export const roomSchema = z.object({
  id: z.string(),
  name: z.string(),
  floor: z.number(),
  qrToken: z.string(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  schedules: z.array(scheduleSchema),
});
export type Room = z.infer<typeof roomSchema>;

// Reports ------------------------------------------------------------------

export const todayReportSchema = z.object({
  date: z.string(),
  timezone: z.string(),
  cleanings: z.object({
    expected: z.number(),
    done: z.number(),
    due: z.number(),
    upcoming: z.number(),
    overdue: z.number(),
  }),
  scansToday: z.number(),
  missedLast7Days: z.number(),
  overdueNow: z.array(
    z.object({ scheduleId: z.string(), room: roomRefSchema, assignee: personRefSchema, window: windowSchema }),
  ),
  staffOnDuty: z.array(
    personRefSchema.extend({
      assigned: z.number(),
      done: z.number(),
      due: z.number(),
      overdue: z.number(),
      activeNow: z.boolean(),
    }),
  ),
});
export type TodayReport = z.infer<typeof todayReportSchema>;

export const overdueReportSchema = z.object({
  from: z.string(),
  to: z.string(),
  timezone: z.string(),
  total: z.number(),
  schedules: z.array(
    z.object({
      scheduleId: z.string(),
      room: roomRefSchema,
      assignee: personRefSchema,
      frequency: frequencySchema,
      window: windowSchema,
      occurrences: z.array(
        z.object({
          date: z.string(),
          status: cleaningStatusSchema,
          windowStartsAt: z.string(),
          windowEndsAt: z.string(),
        }),
      ),
    }),
  ),
});
export type OverdueReport = z.infer<typeof overdueReportSchema>;

// Scans (proof trail) ------------------------------------------------------

export const adminScanSchema = z.object({
  id: z.string(),
  roomId: z.string(),
  userId: z.string(),
  scannedAt: z.string(),
  syncedAt: z.string(),
  checklist: z.array(z.string()),
  hasPhoto: z.boolean(),
  room: roomRefSchema.nullable(),
  photoUrl: z.string().nullable(),
  user: personRefSchema.nullable(),
  syncDelaySeconds: z.number(),
  auditHash: z.string().nullable(),
});
export type AdminScan = z.infer<typeof adminScanSchema>;

export const scanPageSchema = z.object({
  items: z.array(adminScanSchema),
  page: z.number(),
  pageSize: z.number(),
  total: z.number(),
  totalPages: z.number(),
});
export type ScanPage = z.infer<typeof scanPageSchema>;

// Audit --------------------------------------------------------------------

export const auditVerifySchema = z.object({
  valid: z.boolean(),
  totalEntries: z.number(),
  lastHash: z.string().nullable(),
  verifiedAt: z.string(),
  firstInvalid: z
    .object({
      id: z.number(),
      problem: z.enum(["prev_hash_mismatch", "hash_mismatch", "missing_scan"]),
      message: z.string(),
    })
    .nullable(),
});
export type AuditVerification = z.infer<typeof auditVerifySchema>;
