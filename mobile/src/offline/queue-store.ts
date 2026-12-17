import type { SQLiteDatabase } from "expo-sqlite";
import { z } from "zod";
import type { NewScan, PendingScan, QueueStore } from "./types";

interface Row {
  id: string;
  user_id: string;
  qr_token: string;
  room_id: string | null;
  room_name: string | null;
  scanned_at: string;
  checklist: string;
  photo_path: string | null;
  state: PendingScan["state"];
  photo_state: PendingScan["photoState"];
  error: string | null;
  attempts: number;
  created_at: string;
  synced_at: string | null;
}

const checklistSchema = z.array(z.string());

function parseChecklist(raw: string): string[] {
  try {
    const parsed = checklistSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

const toScan = (row: Row): PendingScan => ({
  id: row.id,
  userId: row.user_id,
  qrToken: row.qr_token,
  roomId: row.room_id,
  roomName: row.room_name,
  scannedAt: row.scanned_at,
  checklist: parseChecklist(row.checklist),
  photoPath: row.photo_path,
  state: row.state,
  photoState: row.photo_state,
  error: row.error,
  attempts: row.attempts,
  createdAt: row.created_at,
  syncedAt: row.synced_at,
});

/** The offline queue in SQLite, so queued scans survive app restarts and crashes. */
export function createSqliteQueueStore(db: SQLiteDatabase): QueueStore {
  return {
    async insert(scan: NewScan, createdAt: string) {
      await db.runAsync(
        `INSERT INTO pending_scans
           (id, user_id, qr_token, room_id, room_name, scanned_at, checklist, photo_path, photo_state, created_at)
         VALUES ($id, $userId, $qrToken, $roomId, $roomName, $scannedAt, $checklist, $photoPath, $photoState, $createdAt)`,
        {
          $id: scan.id,
          $userId: scan.userId,
          $qrToken: scan.qrToken,
          $roomId: scan.roomId,
          $roomName: scan.roomName,
          $scannedAt: scan.scannedAt,
          $checklist: JSON.stringify(scan.checklist),
          $photoPath: scan.photoPath,
          $photoState: scan.photoPath === null ? "none" : "pending",
          $createdAt: createdAt,
        },
      );
    },

    async listForUser(userId) {
      const rows = await db.getAllAsync<Row>(
        "SELECT * FROM pending_scans WHERE user_id = $userId ORDER BY scanned_at DESC",
        { $userId: userId },
      );
      return rows.map(toScan);
    },

    async listToSync(userId) {
      const rows = await db.getAllAsync<Row>(
        "SELECT * FROM pending_scans WHERE user_id = $userId AND state = 'pending' ORDER BY scanned_at ASC",
        { $userId: userId },
      );
      return rows.map(toScan);
    },

    async listPhotosToUpload(userId) {
      const rows = await db.getAllAsync<Row>(
        `SELECT * FROM pending_scans
         WHERE user_id = $userId AND state = 'synced' AND photo_state = 'pending'
         ORDER BY scanned_at ASC`,
        { $userId: userId },
      );
      return rows.map(toScan);
    },

    async markSynced(id, syncedAt, room) {
      await db.runAsync(
        `UPDATE pending_scans
         SET state = 'synced', synced_at = $syncedAt, error = NULL, qr_token = '',
             room_id = COALESCE($roomId, room_id), room_name = COALESCE($roomName, room_name)
         WHERE id = $id`,
        { $id: id, $syncedAt: syncedAt, $roomId: room?.id ?? null, $roomName: room?.name ?? null },
      );
    },

    async markRejected(id, message) {
      await db.runAsync(
        `UPDATE pending_scans
         SET state = 'rejected', error = $message, qr_token = '',
             photo_state = CASE WHEN photo_state = 'pending' THEN 'failed' ELSE photo_state END
         WHERE id = $id`,
        { $id: id, $message: message },
      );
    },

    async recordFailure(ids, message) {
      if (ids.length === 0) return;
      await db.withTransactionAsync(async () => {
        for (const id of ids) {
          await db.runAsync(
            "UPDATE pending_scans SET attempts = attempts + 1, error = $message WHERE id = $id",
            { $id: id, $message: message },
          );
        }
      });
    },

    async markPhotoUploaded(id) {
      await db.runAsync("UPDATE pending_scans SET photo_state = 'uploaded', photo_path = NULL WHERE id = $id", {
        $id: id,
      });
    },

    async markPhotoFailed(id, message) {
      await db.runAsync(
        "UPDATE pending_scans SET photo_state = 'failed', photo_path = NULL, error = $message WHERE id = $id",
        { $id: id, $message: message },
      );
    },

    async remove(id) {
      await db.runAsync("DELETE FROM pending_scans WHERE id = $id", { $id: id });
    },

    async purgeFinished(olderThan) {
      const result = await db.runAsync(
        `DELETE FROM pending_scans
         WHERE state = 'synced' AND photo_state IN ('none', 'uploaded', 'failed') AND synced_at < $olderThan`,
        { $olderThan: olderThan },
      );
      return result.changes;
    },
  };
}
