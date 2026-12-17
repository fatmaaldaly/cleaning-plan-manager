import { z } from "zod";
import {
  checklistSchema,
  errorResponseSchema,
  isoDateSchema,
  paginatedSchema,
  paginationQuerySchema,
  personRefSchema,
  roomRefSchema,
  uuidSchema,
} from "../../schemas/common.js";

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

/** One scan as the phone records it: the id is generated on the device, so retries reuse it. */
export const scanInputSchema = z.object({
  scanId: uuidSchema,
  qrToken: z.string().trim().min(1, "QR token is required").max(128),
  /** Device time of the scan, ISO 8601 with offset. */
  scannedAt: z.iso.datetime({ offset: true }),
  checklist: checklistSchema.default([]),
});
export type ScanInput = z.infer<typeof scanInputSchema>;

export const MAX_SYNC_BATCH = 100;

export const syncBodySchema = z.object({
  scans: z.array(scanInputSchema).min(1).max(MAX_SYNC_BATCH),
});

export const myScansQuerySchema = paginationQuerySchema;

export const listScansQuerySchema = paginationQuerySchema
  .extend({
    roomId: uuidSchema.optional(),
    userId: uuidSchema.optional(),
    /** Local dates, inclusive. */
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
  })
  .refine((query) => query.from === undefined || query.to === undefined || query.from <= query.to, {
    message: "`from` must be on or before `to`",
    path: ["from"],
  });
export type ListScansQuery = z.infer<typeof listScansQuerySchema>;

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------
export const scanSchema = z.object({
  id: uuidSchema,
  roomId: uuidSchema,
  userId: uuidSchema,
  scannedAt: z.iso.datetime(),
  syncedAt: z.iso.datetime(),
  checklist: z.array(z.string()),
  hasPhoto: z.boolean(),
});
export type ScanDto = z.infer<typeof scanSchema>;

export const scanWithRoomSchema = scanSchema.extend({ room: roomRefSchema.nullable() });

export const recordScanResponseSchema = z.object({
  /** false when this scan id was already recorded: the stored scan is returned unchanged. */
  created: z.boolean(),
  scan: scanWithRoomSchema,
});

export const syncResultSchema = z.object({
  scanId: uuidSchema,
  status: z.enum(["created", "duplicate", "rejected"]),
  scan: scanWithRoomSchema.nullable(),
  /** Why the scan was rejected; rejected scans will never succeed and can be dropped from the queue. */
  error: errorResponseSchema.nullable(),
});
export type SyncResult = z.infer<typeof syncResultSchema>;

export const syncResponseSchema = z.object({
  results: z.array(syncResultSchema),
  summary: z.object({
    created: z.number().int(),
    duplicate: z.number().int(),
    rejected: z.number().int(),
  }),
});

export const photoResponseSchema = z.object({
  scan: scanSchema,
  photoUrl: z.string(),
});

export const historyItemSchema = scanWithRoomSchema.extend({
  /** Signed URL, valid for one hour. */
  photoUrl: z.string().nullable(),
});

export const myScansResponseSchema = paginatedSchema(historyItemSchema);

export const adminScanSchema = historyItemSchema.extend({
  user: personRefSchema.nullable(),
  /** Seconds between the scan and its arrival on the server; large values mean it was made offline. */
  syncDelaySeconds: z.number().int(),
  /** Hash of the scan's "scan.created" entry in the audit chain. */
  auditHash: z.string().nullable(),
});

export const listScansResponseSchema = paginatedSchema(adminScanSchema);
