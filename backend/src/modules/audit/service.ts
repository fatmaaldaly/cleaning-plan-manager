import { z } from "zod";
import { fromDbError } from "../../lib/db-errors.js";
import type { Db } from "../../lib/supabase.js";
import { auditHash, GENESIS_HASH } from "./canonical.js";

const PAGE_SIZE = 1000;

const auditRowSchema = z.object({
  id: z.number().int(),
  scan_id: z.uuid(),
  actor_id: z.uuid(),
  action: z.enum(["scan.created", "scan.photo_attached"]),
  created_at: z.string(),
  prev_hash: z.string(),
  hash: z.string(),
  scan: z
    .object({
      room_id: z.uuid(),
      user_id: z.uuid(),
      scanned_at: z.string(),
      checklist: z.array(z.string()),
      photo_url: z.string().nullable(),
    })
    .nullable(),
});
type AuditRow = z.infer<typeof auditRowSchema>;

export type ChainProblem = "prev_hash_mismatch" | "hash_mismatch" | "missing_scan";

export interface ChainVerification {
  valid: boolean;
  totalEntries: number;
  /** Hash of the newest entry; record it elsewhere to detect the chain being cut short. */
  lastHash: string | null;
  verifiedAt: string;
  firstInvalid: { id: number; problem: ChainProblem; message: string } | null;
}

const PROBLEM_MESSAGES: Record<ChainProblem, string> = {
  prev_hash_mismatch: "This entry does not link to the entry before it: entries were removed or reordered.",
  hash_mismatch: "This entry's hash does not match its data: the entry or its scan was modified.",
  missing_scan: "The scan this entry refers to no longer exists.",
};

/** Pure check over entries in id order. Exported for unit tests. */
export function verifyEntries(rows: readonly AuditRow[]): Omit<ChainVerification, "verifiedAt"> {
  let expectedPrev = GENESIS_HASH;

  for (const row of rows) {
    let problem: ChainProblem | null = null;
    if (row.prev_hash !== expectedPrev) {
      problem = "prev_hash_mismatch";
    } else if (row.scan === null) {
      problem = "missing_scan";
    } else {
      const computed = auditHash(row.prev_hash, {
        id: row.id,
        scanId: row.scan_id,
        actorId: row.actor_id,
        action: row.action,
        createdAt: row.created_at,
        roomId: row.scan.room_id,
        scanUserId: row.scan.user_id,
        scannedAt: row.scan.scanned_at,
        checklist: row.scan.checklist,
        photoUrl: row.scan.photo_url,
      });
      if (computed !== row.hash) problem = "hash_mismatch";
    }

    if (problem !== null) {
      return {
        valid: false,
        totalEntries: rows.length,
        lastHash: rows.at(-1)?.hash ?? null,
        firstInvalid: { id: row.id, problem, message: PROBLEM_MESSAGES[problem] },
      };
    }
    expectedPrev = row.hash;
  }

  return { valid: true, totalEntries: rows.length, lastHash: rows.at(-1)?.hash ?? null, firstInvalid: null };
}

/**
 * Recomputes the whole chain from the stored rows, independently of the database's
 * own hashing code. Runs as the admin user (RLS: admins can read the audit log and scans).
 */
export async function verifyAuditChain(db: Db): Promise<ChainVerification> {
  const rows: AuditRow[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await db
      .from("audit_log")
      .select("id, scan_id, actor_id, action, created_at, prev_hash, hash, scan:scans(room_id, user_id, scanned_at, checklist, photo_url)")
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (error !== null) throw fromDbError(error, "Could not read the audit log");

    rows.push(...z.array(auditRowSchema).parse(data));
    if (data.length < PAGE_SIZE) break;
  }

  return { ...verifyEntries(rows), verifiedAt: new Date().toISOString() };
}
