/**
 * A scan recorded on this device. It stays in the local queue until the server
 * confirms it, and a little longer so the confirmation screen can show the result.
 *
 * state:      pending → synced | rejected
 * photoState: none | pending → uploaded | failed
 */
export type QueueState = "pending" | "synced" | "rejected";
export type PhotoState = "none" | "pending" | "uploaded" | "failed";

export interface PendingScan {
  /** Client-generated UUID: the scan id on the server too, which makes retries idempotent. */
  id: string;
  userId: string;
  /** Cleared once the scan has been processed, so the room's secret doesn't linger on the device. */
  qrToken: string;
  roomId: string | null;
  roomName: string | null;
  /** Device time of the QR scan, ISO 8601. */
  scannedAt: string;
  checklist: string[];
  /** Local copy of the proof photo, deleted after upload. */
  photoPath: string | null;
  state: QueueState;
  photoState: PhotoState;
  /** Why the scan or its photo was rejected, or the last retryable failure. */
  error: string | null;
  attempts: number;
  createdAt: string;
  syncedAt: string | null;
}

export interface NewScan {
  id: string;
  userId: string;
  qrToken: string;
  roomId: string | null;
  roomName: string | null;
  scannedAt: string;
  checklist: string[];
  photoPath: string | null;
}

/** Storage for the queue. The app uses SQLite (queue-store.ts); tests use memory. */
export interface QueueStore {
  insert(scan: NewScan, createdAt: string): Promise<void>;
  listForUser(userId: string): Promise<PendingScan[]>;
  /** Scans waiting to be sent, oldest scan first. */
  listToSync(userId: string): Promise<PendingScan[]>;
  /** Synced scans whose photo still has to be uploaded. */
  listPhotosToUpload(userId: string): Promise<PendingScan[]>;
  markSynced(id: string, syncedAt: string, room: { id: string; name: string } | null): Promise<void>;
  markRejected(id: string, message: string): Promise<void>;
  recordFailure(ids: readonly string[], message: string): Promise<void>;
  markPhotoUploaded(id: string): Promise<void>;
  markPhotoFailed(id: string, message: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** Drops finished scans (synced, photo done) older than the cutoff. */
  purgeFinished(olderThan: string): Promise<number>;
}

/** Local photo files. */
export interface PhotoFiles {
  exists(path: string): boolean;
  remove(path: string): void;
}
