import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Camera, CloudUpload, ScanLine } from "lucide-react";
import { Link } from "react-router";
import { api } from "@/api/endpoints";
import type { AdminScan } from "@/api/schemas";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { RoomPlate } from "@/components/ui/room-plate";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state-views";
import { env } from "@/config/env";
import { useLive } from "@/features/live/live-context";
import { LiveIndicator } from "@/features/live/live-indicator";
import { cn } from "@/lib/cn";
import { formatDateTime, formatDuration } from "@/lib/format";
import { queryKeys } from "@/lib/query-client";

/** A scan that reached the server this much later than it was made was recorded offline. */
export const OFFLINE_SYNC_SECONDS = 5 * 60;

export function RecentScans() {
  const scans = useQuery({
    queryKey: queryKeys.scans({ recent: true }, 1),
    queryFn: () => api.scans({}, 1, 8),
    refetchInterval: 30_000,
  });

  return (
    <Card>
      <CardHeader
        title="Recent scans"
        description="The latest QR scans from the mobile app"
        actions={
          <>
            <LiveIndicator />
            <Link to="/proof" className="inline-flex items-center gap-1 text-sm font-bold text-brand hover:underline">
              Proof trail <ArrowRight className="size-4" aria-hidden />
            </Link>
          </>
        }
      />
      {scans.isPending ? (
        <ul className="divide-y divide-line" aria-label="Loading">
          {Array.from({ length: 5 }, (_, index) => (
            <li key={index} className="flex items-center gap-3 px-5 py-3">
              <Skeleton className="size-8 rounded-plate" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </li>
          ))}
        </ul>
      ) : scans.isError ? (
        <ErrorState error={scans.error} onRetry={() => void scans.refetch()} />
      ) : scans.data.items.length === 0 ? (
        <EmptyState icon={ScanLine} title="No scans yet" description="Scans appear here as soon as staff scan a room." />
      ) : (
        <ul className="list-enter divide-y divide-line">
          {scans.data.items.map((scan) => (
            <RecentScanRow key={scan.id} scan={scan} />
          ))}
        </ul>
      )}
    </Card>
  );
}

export function RecentScanRow({ scan }: { scan: AdminScan }) {
  const fresh = useLive().freshScanIds.has(scan.id);
  return (
    <li className={cn("flex items-center gap-3 px-5 py-3 transition-colors duration-700", fresh && "bg-brand-soft")}>
      <RoomPlate
        name={scan.room?.name ?? "Deleted room"}
        floor={scan.room?.floor ?? 0}
        to={scan.room === null ? undefined : `/rooms/${scan.room.id}`}
        detail={`${scan.user?.name ?? "Unknown staff"}, ${formatDateTime(scan.scannedAt, env.timeZone)}`}
        className="flex-1"
      />
      <div className="flex shrink-0 items-center gap-1.5">
        {scan.hasPhoto ? <Camera className="size-4 text-fg-muted" aria-label="Has proof photo" /> : null}
        {scan.syncDelaySeconds > OFFLINE_SYNC_SECONDS ? (
          <Badge tone="info" icon={CloudUpload}>
            Synced +{formatDuration(scan.syncDelaySeconds)}
          </Badge>
        ) : null}
      </div>
    </li>
  );
}
