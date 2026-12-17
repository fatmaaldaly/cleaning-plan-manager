import { Banner } from "@/components/ui/banner";
import { useSync } from "@/offline/sync-provider";

/** Offline / waiting-to-sync notice shown at the top of the main tabs. */
export function SyncBanner() {
  const { isOnline, pendingCount, isSyncing, syncNow } = useSync();

  if (!isOnline) {
    return (
      <Banner
        icon="cloud-offline-outline"
        tone="due"
        message={
          pendingCount > 0
            ? `You're offline. ${pendingCount} scan${pendingCount === 1 ? "" : "s"} saved on this phone will sync when you reconnect.`
            : "You're offline. You can keep scanning; cleanings sync when you reconnect."
        }
      />
    );
  }

  if (pendingCount > 0) {
    return (
      <Banner
        icon="cloud-upload-outline"
        tone="pending"
        message={isSyncing ? "Syncing scans…" : `${pendingCount} scan${pendingCount === 1 ? "" : "s"} waiting to sync`}
        {...(isSyncing ? {} : { actionLabel: "Sync now", onAction: () => void syncNow() })}
      />
    );
  }

  return null;
}
