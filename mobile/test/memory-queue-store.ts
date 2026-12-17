import type { NewScan, PendingScan, PhotoFiles, QueueStore } from "@/offline/types";

/** In-memory QueueStore with the same semantics as the SQLite one (src/offline/queue-store.ts). */
export function createMemoryQueueStore(): QueueStore & { rows: Map<string, PendingScan> } {
  const rows = new Map<string, PendingScan>();
  const update = (id: string, patch: Partial<PendingScan>) => {
    const row = rows.get(id);
    if (row !== undefined) rows.set(id, { ...row, ...patch });
  };
  const byScannedAt = (a: PendingScan, b: PendingScan) => a.scannedAt.localeCompare(b.scannedAt);

  return {
    rows,
    async insert(scan: NewScan, createdAt: string) {
      rows.set(scan.id, {
        ...scan,
        state: "pending",
        photoState: scan.photoPath === null ? "none" : "pending",
        error: null,
        attempts: 0,
        createdAt,
        syncedAt: null,
      });
    },
    async listForUser(userId) {
      return [...rows.values()].filter((row) => row.userId === userId).sort((a, b) => byScannedAt(b, a));
    },
    async listToSync(userId) {
      return [...rows.values()].filter((row) => row.userId === userId && row.state === "pending").sort(byScannedAt);
    },
    async listPhotosToUpload(userId) {
      return [...rows.values()]
        .filter((row) => row.userId === userId && row.state === "synced" && row.photoState === "pending")
        .sort(byScannedAt);
    },
    async markSynced(id, syncedAt, room) {
      const row = rows.get(id);
      update(id, {
        state: "synced",
        syncedAt,
        error: null,
        qrToken: "",
        roomId: room?.id ?? row?.roomId ?? null,
        roomName: room?.name ?? row?.roomName ?? null,
      });
    },
    async markRejected(id, message) {
      const row = rows.get(id);
      update(id, {
        state: "rejected",
        error: message,
        qrToken: "",
        photoState: row?.photoState === "pending" ? "failed" : (row?.photoState ?? "none"),
      });
    },
    async recordFailure(ids, message) {
      for (const id of ids) update(id, { attempts: (rows.get(id)?.attempts ?? 0) + 1, error: message });
    },
    async markPhotoUploaded(id) {
      update(id, { photoState: "uploaded", photoPath: null });
    },
    async markPhotoFailed(id, message) {
      update(id, { photoState: "failed", photoPath: null, error: message });
    },
    async remove(id) {
      rows.delete(id);
    },
    async purgeFinished(olderThan) {
      let removed = 0;
      for (const row of rows.values()) {
        if (row.state === "synced" && row.photoState !== "pending" && row.syncedAt !== null && row.syncedAt < olderThan) {
          rows.delete(row.id);
          removed += 1;
        }
      }
      return removed;
    },
  };
}

/** Fake photo files: a set of paths that "exist", recording deletions. */
export function createMemoryFiles(existing: string[] = []): PhotoFiles & { files: Set<string> } {
  const files = new Set(existing);
  return {
    files,
    exists: (path) => files.has(path),
    remove: (path) => {
      files.delete(path);
    },
  };
}
