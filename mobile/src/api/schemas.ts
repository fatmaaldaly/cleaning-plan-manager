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
export type ApiSession = z.infer<typeof sessionSchema>;

export const loginResponseSchema = z.object({ session: sessionSchema, user: profileSchema });

export const registerResponseSchema = z.object({
  user: profileSchema.nullable(),
  session: sessionSchema.nullable(),
  emailConfirmationRequired: z.boolean(),
});

export const messageResponseSchema = z.object({ message: z.string() });

export const pushTokenResponseSchema = z.object({ registered: z.boolean() });

export const cleaningStatusSchema = z.enum(["done", "upcoming", "due", "overdue", "missed"]);
export type CleaningStatus = z.infer<typeof cleaningStatusSchema>;

export const roomRefSchema = z.object({ id: z.string(), name: z.string(), floor: z.number() });
export type RoomRef = z.infer<typeof roomRefSchema>;

export const myRoomSchema = z.object({
  scheduleId: z.string(),
  room: roomRefSchema,
  window: z.object({ start: z.string(), end: z.string() }),
  windowStartsAt: z.string(),
  windowEndsAt: z.string(),
  status: cleaningStatusSchema,
  scan: z.object({ id: z.string(), scannedAt: z.string() }).nullable(),
});
export type MyRoom = z.infer<typeof myRoomSchema>;

export const myRoomsResponseSchema = z.object({
  date: z.string(),
  timezone: z.string(),
  summary: z.object({
    total: z.number(),
    done: z.number(),
    upcoming: z.number(),
    due: z.number(),
    overdue: z.number(),
    missed: z.number(),
  }),
  items: z.array(myRoomSchema),
});
export type MyRoomsResponse = z.infer<typeof myRoomsResponseSchema>;

export const scanSchema = z.object({
  id: z.string(),
  roomId: z.string(),
  userId: z.string(),
  scannedAt: z.string(),
  syncedAt: z.string(),
  checklist: z.array(z.string()),
  hasPhoto: z.boolean(),
  room: roomRefSchema.nullable(),
});

export const recordScanResponseSchema = z.object({ created: z.boolean(), scan: scanSchema });

export const syncResponseSchema = z.object({
  results: z.array(
    z.object({
      scanId: z.string(),
      status: z.enum(["created", "duplicate", "rejected"]),
      scan: scanSchema.nullable(),
      error: z.object({ statusCode: z.number(), error: z.string(), message: z.string() }).nullable(),
    }),
  ),
  summary: z.object({ created: z.number(), duplicate: z.number(), rejected: z.number() }),
});
export type SyncResponse = z.infer<typeof syncResponseSchema>;

export const photoResponseSchema = z.object({ scan: scanSchema.omit({ room: true }), photoUrl: z.string() });

export const historyItemSchema = scanSchema.extend({ photoUrl: z.string().nullable() });
export type HistoryItem = z.infer<typeof historyItemSchema>;

export const historyPageSchema = z.object({
  items: z.array(historyItemSchema),
  page: z.number(),
  pageSize: z.number(),
  total: z.number(),
  totalPages: z.number(),
});
export type HistoryPage = z.infer<typeof historyPageSchema>;
