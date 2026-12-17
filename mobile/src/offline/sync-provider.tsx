import NetInfo from "@react-native-community/netinfo";
import { useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { useSQLiteContext } from "expo-sqlite";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { api } from "@/api/endpoints";
import { useCurrentUser } from "@/auth/auth-provider";
import { queryKeys } from "@/lib/query-keys";
import { isOnlineState } from "./network";
import { persistPhoto, photoFiles } from "./photo-files";
import { createSqliteQueueStore } from "./queue-store";
import { runSync, type SyncReport } from "./sync-engine";
import type { PendingScan } from "./types";

export interface EnqueueInput {
  qrToken: string;
  roomId: string | null;
  roomName: string | null;
  scannedAt: string;
  checklist: string[];
  /** Temporary camera URI; copied into app storage before queueing. */
  photoUri: string | null;
}

interface SyncContextValue {
  /** This user's local scans, newest first (pending, recently synced and rejected). */
  scans: PendingScan[];
  /** Scans not yet accepted by the server. */
  pendingCount: number;
  /** Photos still waiting to upload. */
  photoPendingCount: number;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncAt: string | null;
  lastReport: SyncReport | null;
  enqueue: (input: EnqueueInput) => Promise<PendingScan>;
  syncNow: () => Promise<void>;
  dismiss: (id: string) => Promise<void>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

const RETRY_INTERVAL_MS = 30_000;
const KEEP_FINISHED_MS = 24 * 60 * 60 * 1000;

/**
 * Owns the offline queue for the signed-in user. Every scan goes into the queue first and
 * is then sent; sync runs on reconnect, on app foreground, after each new scan and on a
 * timer while anything is pending. Only one sync runs at a time.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const user = useCurrentUser();
  const queryClient = useQueryClient();
  const store = useMemo(() => createSqliteQueueStore(db), [db]);

  const [scans, setScans] = useState<PendingScan[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [lastReport, setLastReport] = useState<SyncReport | null>(null);
  const running = useRef<Promise<void> | null>(null);

  const refresh = useCallback(async () => {
    setScans(await store.listForUser(user.id));
  }, [store, user.id]);

  const syncNow = useCallback(async () => {
    if (running.current !== null) return running.current;

    const task = (async () => {
      setIsSyncing(true);
      try {
        const report = await runSync({ store, api, files: photoFiles }, user.id);
        setLastReport(report);
        if (!report.offline && report.error === null) setLastSyncAt(new Date().toISOString());
        if (report.created + report.duplicate + report.photosUploaded > 0) {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: queryKeys.myRooms(user.id) }),
            queryClient.invalidateQueries({ queryKey: queryKeys.history(user.id) }),
          ]);
        }
      } catch {
        // 401: the API client has already signed the user out. Anything else is retried later.
      } finally {
        await refresh();
        setIsSyncing(false);
        running.current = null;
      }
    })();
    running.current = task;
    return task;
  }, [store, user.id, queryClient, refresh]);

  const enqueue = useCallback(
    async (input: EnqueueInput): Promise<PendingScan> => {
      const id = randomUUID();
      const photoPath = input.photoUri === null ? null : await persistPhoto(id, input.photoUri);
      await store.insert(
        {
          id,
          userId: user.id,
          qrToken: input.qrToken,
          roomId: input.roomId,
          roomName: input.roomName,
          scannedAt: input.scannedAt,
          checklist: input.checklist,
          photoPath,
        },
        new Date().toISOString(),
      );
      await refresh();
      void syncNow();

      const queued = (await store.listForUser(user.id)).find((scan) => scan.id === id);
      if (queued === undefined) throw new Error("The scan could not be saved on this device");
      return queued;
    },
    [store, user.id, refresh, syncNow],
  );

  const dismiss = useCallback(
    async (id: string) => {
      await store.remove(id);
      await refresh();
    },
    [store, refresh],
  );

  // Initial load: drop old finished entries, show the queue, and try to sync.
  useEffect(() => {
    void (async () => {
      await store.purgeFinished(new Date(Date.now() - KEEP_FINISHED_MS).toISOString());
      await refresh();
      void syncNow();
    })();
  }, [store, refresh, syncNow]);

  // Sync as soon as the connection comes back.
  useEffect(() => {
    let wasOnline = true;
    return NetInfo.addEventListener((state) => {
      const online = isOnlineState(state);
      setIsOnline(online);
      if (online && !wasOnline) void syncNow();
      wasOnline = online;
    });
  }, [syncNow]);

  // ...and whenever the app comes back to the foreground.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncNow();
    });
    return () => subscription.remove();
  }, [syncNow]);

  const pendingCount = scans.filter((scan) => scan.state === "pending").length;
  const photoPendingCount = scans.filter((scan) => scan.state === "synced" && scan.photoState === "pending").length;

  // Keep retrying while something is waiting (covers flaky "connected but no internet" networks).
  useEffect(() => {
    if (pendingCount + photoPendingCount === 0 || !isOnline) return;
    const timer = setInterval(() => void syncNow(), RETRY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [pendingCount, photoPendingCount, isOnline, syncNow]);

  return (
    <SyncContext
      value={{
        scans,
        pendingCount,
        photoPendingCount,
        isOnline,
        isSyncing,
        lastSyncAt,
        lastReport,
        enqueue,
        syncNow,
        dismiss,
      }}
    >
      {children}
    </SyncContext>
  );
}

export function useSync(): SyncContextValue {
  const context = use(SyncContext);
  if (context === null) throw new Error("useSync must be used inside <SyncProvider>");
  return context;
}
