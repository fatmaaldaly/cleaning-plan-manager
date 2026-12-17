import { z } from "zod";
import { fromDbError } from "../../lib/db-errors.js";
import { AppError, conflict, errorBody, notFound } from "../../lib/errors.js";
import { detectImageType } from "../../lib/image.js";
import { signPhotoUrls, type PublicUrl } from "../../lib/photos.js";
import { SCAN_PHOTOS_BUCKET, type Db } from "../../lib/supabase.js";
import { localDayRange } from "../../lib/time.js";
import type { ListScansQuery, ScanDto, ScanInput, SyncResult } from "./schemas.js";

type RoomRef = { id: string; name: string; floor: number };

// ---------------------------------------------------------------------------
// Row parsing
// ---------------------------------------------------------------------------
const SCAN_COLUMNS = "id, room_id, user_id, scanned_at, synced_at, checklist, photo_url";

/** A scans row as returned by PostgREST or by record_scan() (jsonb). */
const scanRowSchema = z.object({
  id: z.uuid(),
  room_id: z.uuid(),
  user_id: z.uuid(),
  scanned_at: z.string(),
  synced_at: z.string(),
  checklist: z.array(z.string()),
  photo_url: z.string().nullable(),
});
type ScanRow = z.infer<typeof scanRowSchema>;

const recordScanResultSchema = z.object({ created: z.boolean(), scan: scanRowSchema });

function toScanDto(row: ScanRow): ScanDto {
  return {
    id: row.id,
    roomId: row.room_id,
    userId: row.user_id,
    scannedAt: new Date(row.scanned_at).toISOString(),
    syncedAt: new Date(row.synced_at).toISOString(),
    checklist: row.checklist,
    hasPhoto: row.photo_url !== null,
  };
}

function paginate(page: number, pageSize: number): { from: number; to: number } {
  const from = (page - 1) * pageSize;
  return { from, to: from + pageSize - 1 };
}

const totalPages = (total: number, pageSize: number): number => Math.max(1, Math.ceil(total / pageSize));

/** Room names for scans. Uses the service client: staff may have scanned a room they are no longer assigned to. */
async function loadRooms(service: Db, roomIds: readonly string[]): Promise<Map<string, RoomRef>> {
  const unique = [...new Set(roomIds)];
  const rooms = new Map<string, RoomRef>();
  if (unique.length === 0) return rooms;

  const { data, error } = await service.from("rooms").select("id, name, floor").in("id", unique);
  if (error !== null) throw fromDbError(error, "Could not load rooms");
  for (const room of data) rooms.set(room.id, room);
  return rooms;
}

// ---------------------------------------------------------------------------
// Recording scans
// ---------------------------------------------------------------------------

/**
 * Records one scan through public.record_scan(), as the user (RLS + auth.uid()).
 * The database does the checks (valid QR, assignment, clock, checklist) and the
 * idempotency in one transaction, so concurrent retries cannot create duplicates.
 */
async function recordOne(db: Db, input: ScanInput): Promise<{ created: boolean; scan: ScanRow }> {
  const { data, error } = await db.rpc("record_scan", {
    p_id: input.scanId,
    p_qr_token: input.qrToken,
    p_scanned_at: input.scannedAt,
    p_checklist: input.checklist,
  });
  if (error !== null) throw fromDbError(error, "Could not record the scan");
  return recordScanResultSchema.parse(data);
}

export async function recordScan(db: Db, service: Db, input: ScanInput) {
  const { created, scan } = await recordOne(db, input);
  const rooms = await loadRooms(service, [scan.room_id]);
  return { created, scan: { ...toScanDto(scan), room: rooms.get(scan.room_id) ?? null } };
}

/**
 * Syncs the offline queue. Scans are applied oldest first so the audit chain follows
 * the order they happened. Each scan gets its own result:
 *   created   – recorded now
 *   duplicate – already recorded earlier (a retry); the stored scan is returned
 *   rejected  – permanently invalid (e.g. unknown QR); the client should drop it
 * Server or database failures abort the whole request with 5xx so the client retries
 * the batch later, which is safe because every scan is idempotent.
 */
export async function syncScans(db: Db, service: Db, inputs: readonly ScanInput[]) {
  const ordered = [...inputs].sort((a, b) => Date.parse(a.scannedAt) - Date.parse(b.scannedAt));
  const outcomes: { input: ScanInput; result: { created: boolean; scan: ScanRow } | AppError }[] = [];

  for (const input of ordered) {
    try {
      outcomes.push({ input, result: await recordOne(db, input) });
    } catch (error) {
      if (error instanceof AppError && error.statusCode < 500) {
        outcomes.push({ input, result: error });
      } else {
        throw error;
      }
    }
  }

  const rooms = await loadRooms(
    service,
    outcomes.flatMap(({ result }) => (result instanceof AppError ? [] : [result.scan.room_id])),
  );

  const results: SyncResult[] = outcomes.map(({ input, result }) =>
    result instanceof AppError
      ? { scanId: input.scanId, status: "rejected", scan: null, error: errorBody(result.statusCode, result.message) }
      : {
          scanId: input.scanId,
          status: result.created ? "created" : "duplicate",
          scan: { ...toScanDto(result.scan), room: rooms.get(result.scan.room_id) ?? null },
          error: null,
        },
  );

  return {
    results,
    summary: {
      created: results.filter((result) => result.status === "created").length,
      duplicate: results.filter((result) => result.status === "duplicate").length,
      rejected: results.filter((result) => result.status === "rejected").length,
    },
  };
}

// ---------------------------------------------------------------------------
// Proof photos
// ---------------------------------------------------------------------------

/**
 * Stores a proof photo for the caller's own scan. Safe to retry: uploading the same
 * scan's photo again before it is attached overwrites the half-finished upload, and
 * once attached, a repeat request with the same file type returns the stored photo.
 */
export async function attachPhoto(db: Db, service: Db, publicUrl: PublicUrl, userId: string, scanId: string, file: Buffer) {
  const { data: scan, error } = await db.from("scans").select(SCAN_COLUMNS).eq("id", scanId).maybeSingle();
  if (error !== null) throw fromDbError(error, "Could not load the scan");
  if (scan === null || scan.user_id !== userId) throw notFound("Scan not found");

  const imageType = detectImageType(file);
  if (imageType === null) throw new AppError(415, "The photo must be a JPEG, PNG or WebP image");

  const path = `${userId}/${scanId}.${imageType.extension}`;
  let row = scanRowSchema.parse(scan);

  if (row.photo_url !== path) {
    if (row.photo_url !== null) throw conflict("This scan already has a photo");

    const upload = await service.storage
      .from(SCAN_PHOTOS_BUCKET)
      .upload(path, file, { contentType: imageType.mimeType, upsert: true });
    if (upload.error !== null) throw new AppError(502, "Could not store the photo", { cause: upload.error });

    const attached = await db.rpc("attach_scan_photo", { p_scan_id: scanId, p_path: path });
    if (attached.error !== null) throw fromDbError(attached.error, "Could not attach the photo");
    row = scanRowSchema.parse(attached.data);
  }

  const urls = await signPhotoUrls(service, publicUrl, [path]);
  const photoUrl = urls.get(path);
  if (photoUrl === undefined) throw new AppError(502, "Could not create a link to the photo");
  return { scan: toScanDto(row), photoUrl };
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

export async function listMyScans(db: Db, service: Db, publicUrl: PublicUrl, userId: string, page: number, pageSize: number) {
  const { from, to } = paginate(page, pageSize);
  const { data, error, count } = await db
    .from("scans")
    .select(SCAN_COLUMNS, { count: "exact" })
    .eq("user_id", userId)
    .order("scanned_at", { ascending: false })
    .range(from, to);
  if (error !== null) throw fromDbError(error, "Could not load scan history");

  const rows = z.array(scanRowSchema).parse(data);
  const [rooms, photoUrls] = await Promise.all([
    loadRooms(service, rows.map((row) => row.room_id)),
    signPhotoUrls(service, publicUrl, rows.map((row) => row.photo_url)),
  ]);

  const total = count ?? rows.length;
  return {
    items: rows.map((row) => ({
      ...toScanDto(row),
      room: rooms.get(row.room_id) ?? null,
      photoUrl: row.photo_url === null ? null : (photoUrls.get(row.photo_url) ?? null),
    })),
    page,
    pageSize,
    total,
    totalPages: totalPages(total, pageSize),
  };
}

const adminScanRowSchema = scanRowSchema.extend({
  room: z.object({ id: z.uuid(), name: z.string(), floor: z.number().int() }).nullable(),
  user: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  audit_log: z.array(z.object({ hash: z.string(), action: z.string() })),
});

/** Admin proof trail: every scan, filterable by room, staff member and local date range. */
export async function listScans(db: Db, service: Db, publicUrl: PublicUrl, query: ListScansQuery, timeZone: string) {
  const { from, to } = paginate(query.page, query.pageSize);
  // Runs as the admin user: RLS lets admins read all scans, rooms (without QR tokens) and the audit log.
  let request = db
    .from("scans")
    .select(`${SCAN_COLUMNS}, room:rooms(id, name, floor), user:profiles(id, name), audit_log(hash, action)`, {
      count: "exact",
    })
    .order("scanned_at", { ascending: false })
    .range(from, to);

  if (query.roomId !== undefined) request = request.eq("room_id", query.roomId);
  if (query.userId !== undefined) request = request.eq("user_id", query.userId);
  if (query.from !== undefined || query.to !== undefined) {
    const range = localDayRange(query.from ?? "2000-01-01", query.to ?? "2100-01-01", timeZone);
    if (query.from !== undefined) request = request.gte("scanned_at", range.start.toISOString());
    if (query.to !== undefined) request = request.lt("scanned_at", range.end.toISOString());
  }

  const { data, error, count } = await request;
  if (error !== null) throw fromDbError(error, "Could not load scans");

  const rows = z.array(adminScanRowSchema).parse(data);
  const photoUrls = await signPhotoUrls(service, publicUrl, rows.map((row) => row.photo_url));
  const total = count ?? rows.length;

  return {
    items: rows.map((row) => ({
      ...toScanDto(row),
      room: row.room,
      user: row.user,
      photoUrl: row.photo_url === null ? null : (photoUrls.get(row.photo_url) ?? null),
      syncDelaySeconds: Math.max(0, Math.round((Date.parse(row.synced_at) - Date.parse(row.scanned_at)) / 1000)),
      auditHash: row.audit_log.find((entry) => entry.action === "scan.created")?.hash ?? null,
    })),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: totalPages(total, query.pageSize),
  };
}
