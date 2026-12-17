import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ScanPayload } from "@/api/endpoints";
import { ApiError, NetworkError } from "@/api/errors";
import type { SyncResponse } from "@/api/schemas";
import { runSync, SYNC_BATCH_SIZE, type SyncApi } from "@/offline/sync-engine";
import type { NewScan } from "@/offline/types";
import { createMemoryFiles, createMemoryQueueStore } from "./memory-queue-store";

const USER = "user-1";
const ROOM = { id: "room-1", name: "Main Kitchen" };
const NOW = new Date("2026-12-17T10:00:00.000Z");

let counter = 0;
function newScan(overrides: Partial<NewScan> = {}): NewScan {
  counter += 1;
  return {
    id: `scan-${String(counter).padStart(4, "0")}`,
    userId: USER,
    qrToken: "t".repeat(32),
    roomId: null,
    roomName: null,
    scannedAt: new Date(Date.UTC(2026, 11, 17, 8, 0, counter)).toISOString(),
    checklist: ["floors_mopped"],
    photoPath: null,
    ...overrides,
  };
}

const serverScan = (payload: ScanPayload) => ({
  id: payload.scanId,
  roomId: ROOM.id,
  userId: USER,
  scannedAt: payload.scannedAt,
  syncedAt: NOW.toISOString(),
  checklist: payload.checklist,
  hasPhoto: false,
  room: { ...ROOM, floor: 1 },
});

function batchOk(scans: ScanPayload[], status: "created" | "duplicate" = "created"): SyncResponse {
  return {
    results: scans.map((scan) => ({ scanId: scan.scanId, status, scan: serverScan(scan), error: null })),
    summary: { created: status === "created" ? scans.length : 0, duplicate: status === "duplicate" ? scans.length : 0, rejected: 0 },
  };
}

function fakeApi(overrides: Partial<SyncApi> = {}) {
  const api = {
    recordScan: vi.fn<SyncApi["recordScan"]>(async (scan) => ({ created: true, scan: serverScan(scan) })),
    syncScans: vi.fn<SyncApi["syncScans"]>(async (scans) => batchOk(scans)),
    uploadPhoto: vi.fn<SyncApi["uploadPhoto"]>(async () => ({})),
  };
  return Object.assign(api, overrides);
}

let store: ReturnType<typeof createMemoryQueueStore>;
let files: ReturnType<typeof createMemoryFiles>;

beforeEach(() => {
  store = createMemoryQueueStore();
  files = createMemoryFiles();
});

const insert = async (...scans: NewScan[]) => {
  for (const scan of scans) await store.insert(scan, NOW.toISOString());
};

describe("runSync", () => {
  it("does nothing when the queue is empty", async () => {
    const api = fakeApi();
    const report = await runSync({ store, api, files, now: () => NOW }, USER);
    expect(report).toMatchObject({ created: 0, duplicate: 0, rejected: 0, offline: false, error: null });
    expect(api.recordScan).not.toHaveBeenCalled();
    expect(api.syncScans).not.toHaveBeenCalled();
  });

  it("sends a single queued scan to POST /scans and marks it synced", async () => {
    const scan = newScan();
    await insert(scan);
    const api = fakeApi();

    const report = await runSync({ store, api, files, now: () => NOW }, USER);

    expect(api.recordScan).toHaveBeenCalledWith({
      scanId: scan.id,
      qrToken: scan.qrToken,
      scannedAt: scan.scannedAt,
      checklist: scan.checklist,
    });
    expect(report.created).toBe(1);
    const row = store.rows.get(scan.id);
    expect(row).toMatchObject({ state: "synced", syncedAt: NOW.toISOString(), qrToken: "", roomName: ROOM.name });
  });

  it("counts an already-recorded scan as a duplicate, not a new cleaning", async () => {
    await insert(newScan());
    const api = fakeApi({ recordScan: vi.fn(async (scan: ScanPayload) => ({ created: false, scan: serverScan(scan) })) });

    const report = await runSync({ store, api, files }, USER);
    expect(report).toMatchObject({ created: 0, duplicate: 1 });
  });

  it("sends a backlog to /scans/sync in batches, oldest first", async () => {
    const scans = Array.from({ length: SYNC_BATCH_SIZE + 5 }, () => newScan());
    await insert(...[...scans].reverse());
    const api = fakeApi();

    const report = await runSync({ store, api, files }, USER);

    expect(api.syncScans).toHaveBeenCalledTimes(2);
    const first = api.syncScans.mock.calls[0]?.[0] ?? [];
    expect(first).toHaveLength(SYNC_BATCH_SIZE);
    expect(first[0]?.scanId).toBe(scans[0]?.id);
    expect(api.syncScans.mock.calls[1]?.[0]).toHaveLength(5);
    expect(report.created).toBe(SYNC_BATCH_SIZE + 5);
    expect([...store.rows.values()].every((row) => row.state === "synced")).toBe(true);
  });

  it("only syncs the given user's scans", async () => {
    await insert(newScan(), newScan({ userId: "someone-else" }));
    const api = fakeApi();
    await runSync({ store, api, files }, USER);
    expect(api.recordScan).toHaveBeenCalledTimes(1);
    expect([...store.rows.values()].filter((row) => row.state === "pending")).toHaveLength(1);
  });

  it("marks rejected batch entries and deletes their photos", async () => {
    const good = newScan();
    const bad = newScan({ photoPath: "photos/bad.jpg" });
    files = createMemoryFiles(["photos/bad.jpg"]);
    await insert(good, bad);
    const api = fakeApi({
      syncScans: vi.fn(async (scans: ScanPayload[]): Promise<SyncResponse> => ({
        results: scans.map((scan) =>
          scan.scanId === bad.id
            ? {
                scanId: scan.scanId,
                status: "rejected" as const,
                scan: null,
                error: { statusCode: 403, error: "Forbidden", message: "You are not assigned to this room" },
              }
            : { scanId: scan.scanId, status: "created" as const, scan: serverScan(scan), error: null },
        ),
        summary: { created: 1, duplicate: 0, rejected: 1 },
      })),
    });

    const report = await runSync({ store, api, files }, USER);

    expect(report).toMatchObject({ created: 1, rejected: 1 });
    expect(store.rows.get(bad.id)).toMatchObject({
      state: "rejected",
      error: "You are not assigned to this room",
      photoState: "failed",
      qrToken: "",
    });
    expect(files.files.has("photos/bad.jpg")).toBe(false);
    expect(store.rows.get(good.id)?.state).toBe("synced");
  });

  it("keeps scans queued and stops when the network is down", async () => {
    const scans = [newScan(), newScan()];
    await insert(...scans);
    const api = fakeApi({ syncScans: vi.fn(async () => Promise.reject(new NetworkError())) });

    const report = await runSync({ store, api, files }, USER);

    expect(report.offline).toBe(true);
    for (const scan of scans) {
      expect(store.rows.get(scan.id)).toMatchObject({ state: "pending", attempts: 1, error: "Waiting for a connection" });
    }
    expect(api.uploadPhoto).not.toHaveBeenCalled();
  });

  it("keeps a scan queued after a server error so it is retried", async () => {
    const scan = newScan();
    await insert(scan);
    const api = fakeApi({
      recordScan: vi.fn(async () => Promise.reject(new ApiError(503, "Service Unavailable", "Database unavailable"))),
    });

    const report = await runSync({ store, api, files }, USER);

    expect(report.error).toBe("Database unavailable");
    expect(store.rows.get(scan.id)).toMatchObject({ state: "pending", attempts: 1 });
  });

  it("rejects a single scan on a permanent 4xx", async () => {
    const scan = newScan();
    await insert(scan);
    const api = fakeApi({
      recordScan: vi.fn(async () => Promise.reject(new ApiError(404, "Not Found", "Unknown QR code"))),
    });

    const report = await runSync({ store, api, files }, USER);

    expect(report.rejected).toBe(1);
    expect(store.rows.get(scan.id)).toMatchObject({ state: "rejected", error: "Unknown QR code" });
  });

  it("falls back to one-by-one when the whole batch is refused, so only the bad scan is rejected", async () => {
    const good = newScan();
    const bad = newScan({ qrToken: "bad" });
    await insert(good, bad);
    const api = fakeApi({
      syncScans: vi.fn(async () => Promise.reject(new ApiError(400, "Bad Request", "scans.1.qrToken: invalid"))),
      recordScan: vi.fn(async (scan: ScanPayload) =>
        scan.qrToken === "bad"
          ? Promise.reject(new ApiError(400, "Bad Request", "Invalid QR token"))
          : { created: true, scan: serverScan(scan) },
      ),
    });

    const report = await runSync({ store, api, files }, USER);

    expect(report).toMatchObject({ created: 1, rejected: 1 });
    expect(store.rows.get(good.id)?.state).toBe("synced");
    expect(store.rows.get(bad.id)?.state).toBe("rejected");
  });

  it("rethrows 401 so the app can sign the user out, leaving the scan queued", async () => {
    const scan = newScan();
    await insert(scan);
    const api = fakeApi({
      recordScan: vi.fn(async () => Promise.reject(new ApiError(401, "Unauthorized", "Session expired"))),
    });

    await expect(runSync({ store, api, files }, USER)).rejects.toMatchObject({ statusCode: 401 });
    expect(store.rows.get(scan.id)?.state).toBe("pending");
  });

  it("does not reject on 429 rate limiting", async () => {
    const scan = newScan();
    await insert(scan);
    const api = fakeApi({
      recordScan: vi.fn(async () => Promise.reject(new ApiError(429, "Too Many Requests", "Slow down"))),
    });

    const report = await runSync({ store, api, files }, USER);
    expect(report.rejected).toBe(0);
    expect(store.rows.get(scan.id)?.state).toBe("pending");
  });

  describe("photos", () => {
    it("uploads the photo after its scan syncs, then deletes the local file", async () => {
      const scan = newScan({ photoPath: "photos/a.jpg" });
      files = createMemoryFiles(["photos/a.jpg"]);
      await insert(scan);
      const api = fakeApi();

      const report = await runSync({ store, api, files }, USER);

      expect(api.uploadPhoto).toHaveBeenCalledWith(scan.id, "photos/a.jpg");
      expect(report.photosUploaded).toBe(1);
      expect(store.rows.get(scan.id)).toMatchObject({ photoState: "uploaded", photoPath: null });
      expect(files.files.size).toBe(0);
    });

    it("marks the photo failed when the file is gone", async () => {
      const scan = newScan({ photoPath: "photos/missing.jpg" });
      await insert(scan);

      const report = await runSync({ store, api: fakeApi(), files }, USER);

      expect(report.photosFailed).toBe(1);
      expect(store.rows.get(scan.id)?.photoState).toBe("failed");
    });

    it("treats 409 (a photo is already attached) as uploaded", async () => {
      const scan = newScan({ photoPath: "photos/a.jpg" });
      files = createMemoryFiles(["photos/a.jpg"]);
      await insert(scan);
      const api = fakeApi({
        uploadPhoto: vi.fn(async () => Promise.reject(new ApiError(409, "Conflict", "This scan already has a photo"))),
      });

      const report = await runSync({ store, api, files }, USER);

      expect(report).toMatchObject({ photosUploaded: 1, photosFailed: 0 });
      expect(store.rows.get(scan.id)?.photoState).toBe("uploaded");
    });

    it("keeps the photo for a retry when offline", async () => {
      const scan = newScan({ photoPath: "photos/a.jpg" });
      files = createMemoryFiles(["photos/a.jpg"]);
      await insert(scan);
      const api = fakeApi({ uploadPhoto: vi.fn(async () => Promise.reject(new NetworkError())) });

      const report = await runSync({ store, api, files }, USER);

      expect(report.offline).toBe(true);
      expect(store.rows.get(scan.id)).toMatchObject({ state: "synced", photoState: "pending" });
      expect(files.files.has("photos/a.jpg")).toBe(true);
    });

    it("is safe to run again: a second run sends nothing", async () => {
      await insert(newScan({ photoPath: "photos/a.jpg" }));
      files = createMemoryFiles(["photos/a.jpg"]);
      const api = fakeApi();

      await runSync({ store, api, files }, USER);
      const second = await runSync({ store, api, files }, USER);

      expect(second).toMatchObject({ created: 0, duplicate: 0, photosUploaded: 0 });
      expect(api.recordScan).toHaveBeenCalledTimes(1);
      expect(api.uploadPhoto).toHaveBeenCalledTimes(1);
    });
  });
});
