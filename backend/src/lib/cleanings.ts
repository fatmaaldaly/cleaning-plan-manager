import { z } from "zod";
import { cleaningStatusSchema, frequencySchema, type CleaningStatus } from "../schemas/common.js";
import { fromDbError } from "./db-errors.js";
import type { Db } from "./supabase.js";
import { timeInZone } from "./time.js";

/**
 * Typed access to public.expected_cleanings(): every schedule expanded into one row per
 * day it applies, matched to the first scan inside its window, with a status.
 */

// Validated at runtime: generated types mark function columns as non-null even when they can be null.
const rowSchema = z.object({
  schedule_id: z.uuid(),
  room_id: z.uuid(),
  room_name: z.string(),
  floor: z.number().int(),
  assigned_to: z.uuid(),
  assignee_name: z.string(),
  frequency: frequencySchema,
  slot_date: z.string(),
  window_start: z.string(),
  window_end: z.string(),
  status: cleaningStatusSchema,
  scan_id: z.uuid().nullable(),
  scanned_at: z.string().nullable(),
  scanned_by: z.uuid().nullable(),
});

export interface ExpectedCleaning {
  scheduleId: string;
  room: { id: string; name: string; floor: number };
  assignee: { id: string; name: string };
  frequency: z.infer<typeof frequencySchema>;
  /** Local date of the slot, "YYYY-MM-DD". */
  date: string;
  /** Local wall-clock window, "HH:MM". */
  window: { start: string; end: string };
  windowStartsAt: string;
  windowEndsAt: string;
  status: CleaningStatus;
  scan: { id: string; scannedAt: string; scannedBy: string } | null;
}

export interface ExpectedCleaningsQuery {
  from: string;
  to: string;
  timeZone: string;
  roomId?: string;
  assignedTo?: string;
  statuses?: readonly CleaningStatus[];
}

const toIso = (timestamp: string): string => new Date(timestamp).toISOString();

export async function fetchExpectedCleanings(db: Db, query: ExpectedCleaningsQuery): Promise<ExpectedCleaning[]> {
  let request = db.rpc("expected_cleanings", { p_from: query.from, p_to: query.to, p_tz: query.timeZone });
  if (query.roomId !== undefined) request = request.eq("room_id", query.roomId);
  if (query.assignedTo !== undefined) request = request.eq("assigned_to", query.assignedTo);
  if (query.statuses !== undefined) request = request.in("status", [...query.statuses]);

  const { data, error } = await request;
  if (error !== null) throw fromDbError(error, "Could not load the cleaning schedule");

  return z
    .array(rowSchema)
    .parse(data)
    .map((row) => {
      const windowStart = new Date(row.window_start);
      const windowEnd = new Date(row.window_end);
      return {
        scheduleId: row.schedule_id,
        room: { id: row.room_id, name: row.room_name, floor: row.floor },
        assignee: { id: row.assigned_to, name: row.assignee_name },
        frequency: row.frequency,
        date: row.slot_date,
        window: { start: timeInZone(windowStart, query.timeZone), end: timeInZone(windowEnd, query.timeZone) },
        windowStartsAt: windowStart.toISOString(),
        windowEndsAt: windowEnd.toISOString(),
        status: row.status,
        scan:
          row.scan_id === null || row.scanned_at === null || row.scanned_by === null
            ? null
            : { id: row.scan_id, scannedAt: toIso(row.scanned_at), scannedBy: row.scanned_by },
      };
    });
}

export function countByStatus(items: readonly { status: CleaningStatus }[]): Record<CleaningStatus, number> {
  const counts: Record<CleaningStatus, number> = { done: 0, upcoming: 0, due: 0, overdue: 0, missed: 0 };
  for (const item of items) counts[item.status] += 1;
  return counts;
}
