import { toCsv, type CsvValue } from "../../lib/csv.js";
import { dateInZone, dateTimeInZone, timeInZone } from "../../lib/time.js";
import type { ProofReport } from "./service.js";

const HEADER = [
  "record",
  "date",
  "time",
  "room",
  "floor",
  "staff",
  "scheduled_window",
  "scanned_at",
  "synced_at",
  "within_schedule",
  "checklist",
  "photo",
  "scan_id",
  "audit_hash",
] as const;

/** One row per scan (record = cleaning) and one per expected cleaning that did not happen (record = missed). */
export function proofToCsv(report: ProofReport): string {
  const { room, timeZone } = report;

  const cleanings: CsvValue[][] = report.scans.map((scan) => {
    const scannedAt = new Date(scan.scannedAt);
    return [
      "cleaning",
      dateInZone(scannedAt, timeZone),
      timeInZone(scannedAt, timeZone),
      room.name,
      room.floor,
      scan.staff,
      null,
      dateTimeInZone(scannedAt, timeZone),
      dateTimeInZone(new Date(scan.syncedAt), timeZone),
      scan.withinSchedule ? "yes" : "no",
      scan.checklist.join("; "),
      scan.hasPhoto ? "yes" : "no",
      scan.scanId,
      scan.auditHash,
    ];
  });

  const missed: CsvValue[][] = report.missed.map((slot) => [
    slot.status,
    slot.date,
    slot.window.start,
    room.name,
    room.floor,
    slot.assignee.name,
    `${slot.window.start}-${slot.window.end}`,
    null,
    null,
    null,
    null,
    null,
    null,
    null,
  ]);

  const rows = [...cleanings, ...missed].sort((a, b) =>
    `${String(a[1])} ${String(a[2])}`.localeCompare(`${String(b[1])} ${String(b[2])}`),
  );
  return toCsv(HEADER, rows);
}
