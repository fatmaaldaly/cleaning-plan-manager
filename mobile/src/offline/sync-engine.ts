import type { ScanPayload } from "@/api/endpoints";
import { ApiError, NetworkError } from "@/api/errors";
import type { SyncResponse } from "@/api/schemas";
import type { PendingScan, PhotoFiles, QueueStore } from "./types";

/**
 * Sends the offline queue to the server. Pure logic: storage, HTTP and files are
 * passed in, so it can be unit tested without a device.
 *
 * Safe to run any number of times: every scan carries its client-generated id, and the
 * server returns the stored scan for an id it already has, so a retry after a timeout,
 * a crash mid-sync or a flaky connection never records a cleaning twice.
 */

export const SYNC_BATCH_SIZE = 100;

export interface SyncApi {
  recordScan(scan: ScanPayload): Promise<{ created: boolean; scan: { room: { id: string; name: string } | null } }>;
  syncScans(scans: ScanPayload[]): Promise<SyncResponse>;
  uploadPhoto(scanId: string, path: string): Promise<unknown>;
}

export interface SyncDeps {
  store: QueueStore;
  api: SyncApi;
  files: PhotoFiles;
  now?: () => Date;
}

export interface SyncReport {
  created: number;
  duplicate: number;
  rejected: number;
  photosUploaded: number;
  photosFailed: number;
  /** Stopped early because the server couldn't be reached; the rest will be retried. */
  offline: boolean;
  /** A retryable server error that stopped the run. */
  error: string | null;
}

const emptyReport = (): SyncReport => ({
  created: 0,
  duplicate: 0,
  rejected: 0,
  photosUploaded: 0,
  photosFailed: 0,
  offline: false,
  error: null,
});

const toPayload = (scan: PendingScan): ScanPayload => ({
  scanId: scan.id,
  qrToken: scan.qrToken,
  scannedAt: scan.scannedAt,
  checklist: scan.checklist,
});

/** 4xx (except 401, 408, 429): this request will never succeed, so stop retrying it. */
const isPermanent = (error: ApiError): boolean =>
  error.statusCode >= 400 && error.statusCode < 500 && ![401, 408, 429].includes(error.statusCode);

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) chunks.push(items.slice(index, index + size));
  return chunks;
}

class StopSync extends Error {}

async function rejectScan(deps: SyncDeps, scan: PendingScan, message: string, report: SyncReport): Promise<void> {
  await deps.store.markRejected(scan.id, message);
  if (scan.photoPath !== null) deps.files.remove(scan.photoPath);
  report.rejected += 1;
}

/** Handles a failure of a whole request. Returns normally if the caller may continue. */
async function handleRequestError(
  deps: SyncDeps,
  error: unknown,
  scans: readonly PendingScan[],
  report: SyncReport,
): Promise<void> {
  if (error instanceof NetworkError) {
    await deps.store.recordFailure(
      scans.map((scan) => scan.id),
      "Waiting for a connection",
    );
    report.offline = true;
    throw new StopSync();
  }
  if (error instanceof ApiError && error.statusCode === 401) throw error; // session expired: auth signs out
  if (error instanceof ApiError && isPermanent(error) && scans.length === 1) {
    const [scan] = scans;
    if (scan !== undefined) await rejectScan(deps, scan, error.message, report);
    return;
  }
  const message = error instanceof ApiError ? error.message : "Unexpected error while syncing";
  await deps.store.recordFailure(
    scans.map((scan) => scan.id),
    message,
  );
  report.error = message;
  throw new StopSync();
}

async function syncOne(deps: SyncDeps, scan: PendingScan, report: SyncReport, syncedAt: string): Promise<void> {
  try {
    const result = await deps.api.recordScan(toPayload(scan));
    await deps.store.markSynced(scan.id, syncedAt, result.scan.room);
    if (result.created) report.created += 1;
    else report.duplicate += 1;
  } catch (error) {
    await handleRequestError(deps, error, [scan], report);
  }
}

async function syncBatch(deps: SyncDeps, batch: PendingScan[], report: SyncReport, syncedAt: string): Promise<void> {
  let response: SyncResponse;
  try {
    response = await deps.api.syncScans(batch.map(toPayload));
  } catch (error) {
    // A 4xx for the whole batch means one entry is malformed: retry one by one so only that one is rejected.
    if (error instanceof ApiError && isPermanent(error)) {
      for (const scan of batch) await syncOne(deps, scan, report, syncedAt);
      return;
    }
    await handleRequestError(deps, error, batch, report);
    return;
  }

  const byId = new Map(batch.map((scan) => [scan.id, scan]));
  for (const result of response.results) {
    const scan = byId.get(result.scanId);
    if (scan === undefined) continue;
    if (result.status === "rejected") {
      await rejectScan(deps, scan, result.error?.message ?? "The server rejected this scan", report);
    } else {
      await deps.store.markSynced(scan.id, syncedAt, result.scan?.room ?? null);
      if (result.status === "created") report.created += 1;
      else report.duplicate += 1;
    }
  }
}

async function uploadPhotos(deps: SyncDeps, userId: string, report: SyncReport): Promise<void> {
  for (const scan of await deps.store.listPhotosToUpload(userId)) {
    if (scan.photoPath === null || !deps.files.exists(scan.photoPath)) {
      await deps.store.markPhotoFailed(scan.id, "The photo file is no longer on this device");
      report.photosFailed += 1;
      continue;
    }
    try {
      await deps.api.uploadPhoto(scan.id, scan.photoPath);
      await deps.store.markPhotoUploaded(scan.id);
      deps.files.remove(scan.photoPath);
      report.photosUploaded += 1;
    } catch (error) {
      // A repeat upload returns 200 with the stored photo; 409 means a photo is already attached
      // to this scan (e.g. from an earlier attempt), so either way the scan has its proof photo.
      if (error instanceof ApiError && error.statusCode === 409) {
        await deps.store.markPhotoUploaded(scan.id);
        deps.files.remove(scan.photoPath);
        report.photosUploaded += 1;
        continue;
      }
      if (error instanceof ApiError && isPermanent(error)) {
        await deps.store.markPhotoFailed(scan.id, error.message);
        deps.files.remove(scan.photoPath);
        report.photosFailed += 1;
        continue;
      }
      await handleRequestError(deps, error, [], report);
    }
  }
}

export async function runSync(deps: SyncDeps, userId: string): Promise<SyncReport> {
  const report = emptyReport();
  const syncedAt = (deps.now ?? (() => new Date()))().toISOString();

  try {
    const queued = await deps.store.listToSync(userId);
    // A single scan goes to POST /scans; a backlog goes to the batch endpoint.
    if (queued.length === 1 && queued[0] !== undefined) {
      await syncOne(deps, queued[0], report, syncedAt);
    } else {
      for (const batch of chunk(queued, SYNC_BATCH_SIZE)) await syncBatch(deps, batch, report, syncedAt);
    }
    await uploadPhotos(deps, userId, report);
  } catch (error) {
    if (!(error instanceof StopSync)) throw error;
  }
  return report;
}
