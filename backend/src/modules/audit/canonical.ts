import { createHash } from "node:crypto";

/**
 * TypeScript twin of private.audit_canonical() in
 * supabase/migrations/20261217120003_audit_chain.sql. KEEP THE TWO IN SYNC.
 *
 *   hash = sha256_hex(prev_hash || canonical)
 *   canonical = v1|id|scan_id|actor_id|action|created_at_ms|room_id|scan_user_id|scanned_at_ms|checklist|photo
 */

export const GENESIS_HASH = "0".repeat(64);

export interface AuditEntryForHash {
  id: number;
  scanId: string;
  actorId: string;
  action: "scan.created" | "scan.photo_attached";
  /** ISO timestamp; the database stores millisecond precision. */
  createdAt: string;
  roomId: string;
  scanUserId: string;
  scannedAt: string;
  checklist: readonly string[];
  photoUrl: string | null;
}

const epochMs = (timestamp: string): string => String(Date.parse(timestamp));

export function auditCanonical(entry: AuditEntryForHash): string {
  return [
    "v1",
    String(entry.id),
    entry.scanId,
    entry.actorId,
    entry.action,
    epochMs(entry.createdAt),
    entry.roomId,
    entry.scanUserId,
    epochMs(entry.scannedAt),
    entry.checklist.join(","),
    entry.action === "scan.photo_attached" ? (entry.photoUrl ?? "") : "",
  ].join("|");
}

export function auditHash(prevHash: string, entry: AuditEntryForHash): string {
  return createHash("sha256").update(prevHash + auditCanonical(entry), "utf8").digest("hex");
}
