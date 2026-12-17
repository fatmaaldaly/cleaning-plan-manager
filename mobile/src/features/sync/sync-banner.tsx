import { useEffect, useRef, useState } from "react";
import { Banner } from "@/components/ui/banner";
import { useSync } from "@/offline/sync-provider";

const SYNCED_NOTICE_MS = 4000;

const scansLabel = (count: number) => `${count} scan${count === 1 ? "" : "s"}`;

/** Offline / syncing / just-synced notice shown at the top of the main tabs. */
export function SyncBanner() {
  const { isOnline, pendingCount, isSyncing, syncNow, lastReport } = useSync();
  const syncingCount = useRef(0);
  const [justSynced, setJustSynced] = useState<number | null>(null);

  // Remember how many scans a run started with, then confirm briefly once they are all through.
  useEffect(() => {
    if (isSyncing) {
      syncingCount.current = Math.max(syncingCount.current, pendingCount);
      return;
    }
    const sent = syncingCount.current;
    syncingCount.current = 0;
    if (sent === 0 || pendingCount > 0 || lastReport === null || lastReport.offline || lastReport.error !== null) return;
    setJustSynced(sent);
    const timer = setTimeout(() => setJustSynced(null), SYNCED_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [isSyncing, pendingCount, lastReport]);

  if (!isOnline) {
    return (
      <Banner
        icon="cloud-offline-outline"
        tone="pending"
        message={
          pendingCount > 0
            ? `Offline. ${scansLabel(pendingCount)} saved on this phone will sync when you reconnect.`
            : "Offline. Keep scanning; cleanings sync when you reconnect."
        }
      />
    );
  }

  if (isSyncing && pendingCount > 0) {
    return <Banner icon="cloud-upload-outline" tone="pending" busy message={`Syncing ${scansLabel(pendingCount)}…`} />;
  }

  if (pendingCount > 0) {
    return (
      <Banner
        icon="cloud-upload-outline"
        tone="pending"
        message={`${scansLabel(pendingCount)} waiting to sync`}
        actionLabel="Sync now"
        onAction={() => void syncNow()}
      />
    );
  }

  if (justSynced !== null) {
    return <Banner icon="checkmark-circle-outline" tone="done" message={`${scansLabel(justSynced)} synced`} />;
  }

  return null;
}
