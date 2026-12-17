import { z } from "zod";
import { countByStatus, fetchExpectedCleanings, type ExpectedCleaning } from "../../lib/cleanings.js";
import { fromDbError } from "../../lib/db-errors.js";
import { notFound, unprocessable } from "../../lib/errors.js";
import type { Db } from "../../lib/supabase.js";
import { addDays, daysBetween, localDayRange, todayInZone } from "../../lib/time.js";
import { verifyAuditChain } from "../audit/service.js";

/** Longest period one report may cover. */
const MAX_REPORT_DAYS = 366;
const DEFAULT_REPORT_DAYS = 7;
const MAX_PROOF_SCANS = 10_000;

export interface DateRange {
  from: string;
  to: string;
}

/** Fills in the default range (last 7 days) and enforces the maximum length. */
export function resolveRange(query: { from?: string | undefined; to?: string | undefined }, timeZone: string): DateRange {
  const to = query.to ?? todayInZone(timeZone);
  const from = query.from ?? addDays(to, -(DEFAULT_REPORT_DAYS - 1));
  if (daysBetween(from, to) >= MAX_REPORT_DAYS) {
    throw unprocessable(`A report can cover at most ${MAX_REPORT_DAYS} days`);
  }
  return { from, to };
}

// ---------------------------------------------------------------------------
// Dashboard KPIs
// ---------------------------------------------------------------------------
export async function todaySummary(db: Db, timeZone: string) {
  const date = todayInZone(timeZone);
  const { start, end } = localDayRange(date, date, timeZone);

  const [today, missed, scans] = await Promise.all([
    fetchExpectedCleanings(db, { from: date, to: date, timeZone }),
    fetchExpectedCleanings(db, { from: addDays(date, -7), to: addDays(date, -1), timeZone, statuses: ["missed"] }),
    db
      .from("scans")
      .select("id", { count: "exact", head: true })
      .gte("scanned_at", start.toISOString())
      .lt("scanned_at", end.toISOString()),
  ]);
  if (scans.error !== null) throw fromDbError(scans.error, "Could not count today's scans");

  const counts = countByStatus(today);

  const staff = new Map<string, { id: string; name: string; items: ExpectedCleaning[] }>();
  for (const item of today) {
    const entry = staff.get(item.assignee.id) ?? { ...item.assignee, items: [] };
    entry.items.push(item);
    staff.set(item.assignee.id, entry);
  }

  return {
    date,
    timezone: timeZone,
    cleanings: {
      expected: today.length,
      done: counts.done,
      due: counts.due,
      upcoming: counts.upcoming,
      overdue: counts.overdue,
    },
    scansToday: scans.count ?? 0,
    missedLast7Days: missed.length,
    overdueNow: today
      .filter((item) => item.status === "overdue")
      .map((item) => ({ scheduleId: item.scheduleId, room: item.room, assignee: item.assignee, window: item.window })),
    staffOnDuty: [...staff.values()]
      .map(({ id, name, items }) => {
        const byStatus = countByStatus(items);
        return {
          id,
          name,
          assigned: items.length,
          done: byStatus.done,
          due: byStatus.due,
          overdue: byStatus.overdue,
          activeNow: byStatus.due > 0,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

// ---------------------------------------------------------------------------
// Overdue / missed cleanings per schedule
// ---------------------------------------------------------------------------
export async function overdueReport(db: Db, range: DateRange, timeZone: string) {
  const items = await fetchExpectedCleanings(db, { ...range, timeZone, statuses: ["overdue", "missed"] });

  const bySchedule = new Map<string, { first: ExpectedCleaning; occurrences: ExpectedCleaning[] }>();
  for (const item of items) {
    const group = bySchedule.get(item.scheduleId) ?? { first: item, occurrences: [] };
    group.occurrences.push(item);
    bySchedule.set(item.scheduleId, group);
  }

  return {
    ...range,
    timezone: timeZone,
    total: items.length,
    schedules: [...bySchedule.values()]
      .map(({ first, occurrences }) => ({
        scheduleId: first.scheduleId,
        room: first.room,
        assignee: first.assignee,
        frequency: first.frequency,
        window: first.window,
        occurrences: occurrences
          .map((item) => ({
            date: item.date,
            status: item.status,
            windowStartsAt: item.windowStartsAt,
            windowEndsAt: item.windowEndsAt,
          }))
          .sort((a, b) => b.windowStartsAt.localeCompare(a.windowStartsAt)),
      }))
      .sort((a, b) => b.occurrences.length - a.occurrences.length || a.room.name.localeCompare(b.room.name)),
  };
}

// ---------------------------------------------------------------------------
// Proof export for one room and period
// ---------------------------------------------------------------------------
export interface ProofScan {
  scanId: string;
  scannedAt: string;
  syncedAt: string;
  staff: string;
  checklist: string[];
  hasPhoto: boolean;
  /** true when the scan fell inside a scheduled window. */
  withinSchedule: boolean;
  auditHash: string | null;
}

export interface ProofReport {
  room: { id: string; name: string; floor: number };
  range: DateRange;
  timeZone: string;
  generatedAt: string;
  generatedBy: string;
  chain: { valid: boolean; totalEntries: number; lastHash: string | null };
  summary: { expected: number; done: number; missed: number; overdue: number; scans: number };
  scans: ProofScan[];
  /** Expected cleanings in the period that did not happen. */
  missed: ExpectedCleaning[];
}

const proofScanRowSchema = z.object({
  id: z.uuid(),
  scanned_at: z.string(),
  synced_at: z.string(),
  checklist: z.array(z.string()),
  photo_url: z.string().nullable(),
  user: z.object({ name: z.string() }).nullable(),
  audit_log: z.array(z.object({ hash: z.string(), action: z.string() })),
});

/** Gathers everything the proof export shows. Runs as the admin user (RLS applies). */
export async function buildProofReport(
  db: Db,
  roomId: string,
  range: DateRange,
  timeZone: string,
  generatedBy: string,
): Promise<ProofReport> {
  const room = await db.from("rooms").select("id, name, floor").eq("id", roomId).maybeSingle();
  if (room.error !== null) throw fromDbError(room.error, "Could not load room");
  if (room.data === null) throw notFound("Room not found");

  const { start, end } = localDayRange(range.from, range.to, timeZone);
  const [slots, scans, chain] = await Promise.all([
    fetchExpectedCleanings(db, { ...range, timeZone, roomId }),
    db
      .from("scans")
      .select("id, scanned_at, synced_at, checklist, photo_url, user:profiles(name), audit_log(hash, action)")
      .eq("room_id", roomId)
      .gte("scanned_at", start.toISOString())
      .lt("scanned_at", end.toISOString())
      .order("scanned_at")
      .limit(MAX_PROOF_SCANS),
    verifyAuditChain(db),
  ]);
  if (scans.error !== null) throw fromDbError(scans.error, "Could not load scans");

  const matchedScanIds = new Set(slots.flatMap((slot) => (slot.scan === null ? [] : [slot.scan.id])));
  const counts = countByStatus(slots);
  const scanRows = z.array(proofScanRowSchema).parse(scans.data);

  return {
    room: room.data,
    range,
    timeZone,
    generatedAt: new Date().toISOString(),
    generatedBy,
    chain: { valid: chain.valid, totalEntries: chain.totalEntries, lastHash: chain.lastHash },
    summary: {
      expected: slots.length,
      done: counts.done,
      missed: counts.missed,
      overdue: counts.overdue,
      scans: scanRows.length,
    },
    scans: scanRows.map((row) => ({
      scanId: row.id,
      scannedAt: new Date(row.scanned_at).toISOString(),
      syncedAt: new Date(row.synced_at).toISOString(),
      staff: row.user?.name ?? "Unknown",
      checklist: row.checklist,
      hasPhoto: row.photo_url !== null,
      withinSchedule: matchedScanIds.has(row.id),
      auditHash: row.audit_log.find((entry) => entry.action === "scan.created")?.hash ?? null,
    })),
    missed: slots.filter((slot) => slot.status === "missed" || slot.status === "overdue"),
  };
}

export function proofFileName(report: ProofReport, extension: "csv" | "pdf"): string {
  const slug = report.room.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "room";
  return `proof-${slug}-${report.range.from}-to-${report.range.to}.${extension}`;
}
