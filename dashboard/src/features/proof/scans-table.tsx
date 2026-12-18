import { Camera, Check, ChevronLeft, ChevronRight, CloudUpload, Copy, ImageOff, ScanLine, Zap } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { AdminScan, ScanPage } from "@/api/schemas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { RoomPlate } from "@/components/ui/room-plate";
import { EmptyState } from "@/components/ui/state-views";
import { tableHeadClasses } from "@/components/ui/styles";
import { env } from "@/config/env";
import { useLive } from "@/features/live/live-context";
import { cn } from "@/lib/cn";
import { OFFLINE_SYNC_SECONDS } from "@/features/overview/recent-scans";
import { checklistLabel, formatDateTime, formatDuration, shortHash } from "@/lib/format";

export function ScansTable({
  data,
  onPage,
  filtered,
  onClearFilters,
}: {
  data: ScanPage;
  onPage: (page: number) => void;
  filtered: boolean;
  onClearFilters: () => void;
}) {
  const [photo, setPhoto] = useState<AdminScan | null>(null);
  const { freshScanIds } = useLive();

  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={ScanLine}
        title="No scans in this view"
        description={filtered ? "Nothing matches these filters. Try a longer period or another room." : "Scans from the mobile app appear here."}
        action={
          filtered ? (
            <Button variant="secondary" onClick={onClearFilters}>
              Reset filters
            </Button>
          ) : undefined
        }
      />
    );
  }

  const first = (data.page - 1) * data.pageSize + 1;
  const last = first + data.items.length - 1;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className={tableHeadClasses}>
              <th scope="col" className="px-5 py-3">Scanned</th>
              <th scope="col" className="px-3 py-3">Room</th>
              <th scope="col" className="hidden px-3 py-3 xl:table-cell">Staff</th>
              <th scope="col" className="px-3 py-3">Checklist</th>
              <th scope="col" className="px-3 py-3">Photo</th>
              <th scope="col" className="px-3 py-3">Sync</th>
              <th scope="col" className="px-5 py-3">Audit hash</th>
            </tr>
          </thead>
          <tbody className="list-enter divide-y divide-line">
            {data.items.map((scan) => (
              <tr key={scan.id} className={cn("align-top transition-colors duration-700", freshScanIds.has(scan.id) && "bg-brand-soft")}>
                <td className="px-5 py-3 whitespace-nowrap text-fg tabular-nums">{formatDateTime(scan.scannedAt, env.timeZone)}</td>
                <td className="px-3 py-3 whitespace-nowrap">
                  <RoomPlate
                    name={scan.room?.name ?? "Deleted room"}
                    floor={scan.room?.floor ?? 0}
                    detail={
                      <>
                        Floor {scan.room?.floor ?? "?"}
                        <span className="xl:hidden">, {scan.user?.name ?? "unknown staff"}</span>
                      </>
                    }
                  />
                </td>
                <td className="hidden px-3 py-3 whitespace-nowrap text-fg xl:table-cell">{scan.user?.name ?? "Unknown"}</td>
                <td className="px-3 py-3 whitespace-nowrap">
                  {scan.checklist.length === 0 ? (
                    <span className="text-fg-muted">–</span>
                  ) : (
                    <span title={scan.checklist.map(checklistLabel).join("\n")} className="inline-flex items-center gap-1 text-fg">
                      <Check className="size-4 text-done" aria-hidden />
                      {scan.checklist.length} of 5
                      <span className="sr-only">: {scan.checklist.map(checklistLabel).join(", ")}</span>
                    </span>
                  )}
                </td>
                <td className="px-3 py-3">
                  {scan.photoUrl === null ? (
                    <span className="text-fg-muted">–</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPhoto(scan)}
                      className="group relative block size-10 overflow-hidden rounded-md border border-line"
                      aria-label={`View proof photo for ${scan.room?.name ?? "room"}`}
                    >
                      <PhotoThumb src={scan.photoUrl} />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                        <Camera className="size-4 text-white" aria-hidden />
                      </span>
                    </button>
                  )}
                </td>
                <td className="px-3 py-3 whitespace-nowrap">
                  {scan.syncDelaySeconds > OFFLINE_SYNC_SECONDS ? (
                    <Badge tone="info" icon={CloudUpload} className="cursor-help">
                      <span title={`Scanned offline, reached the server ${formatDuration(scan.syncDelaySeconds)} later`}>
                        Offline +{formatDuration(scan.syncDelaySeconds)}
                      </span>
                    </Badge>
                  ) : (
                    <Badge tone="neutral" icon={Zap}>
                      Live
                    </Badge>
                  )}
                </td>
                <td className="px-5 py-3">{scan.auditHash === null ? <span className="text-fg-muted">–</span> : <HashCell hash={scan.auditHash} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm text-fg-muted">
        <span>
          Showing <span className="font-bold text-fg tabular-nums">{first}–{last}</span> of{" "}
          <span className="font-bold text-fg tabular-nums">{data.total}</span> scans
        </span>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" icon={ChevronLeft} disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>
            Previous
          </Button>
          <span className="tabular-nums">
            Page {data.page} of {Math.max(data.totalPages, 1)}
          </span>
          <Button size="sm" variant="secondary" disabled={data.page >= data.totalPages} onClick={() => onPage(data.page + 1)}>
            Next <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      </div>

      {photo === null || photo.photoUrl === null ? null : (
        <Dialog
          open
          onClose={() => setPhoto(null)}
          title={`Proof photo · ${photo.room?.name ?? "Room"}`}
          description={`${photo.user?.name ?? "Unknown"} · ${formatDateTime(photo.scannedAt, env.timeZone)}`}
        >
          <ProofPhoto src={photo.photoUrl} alt={`Proof photo for ${photo.room?.name ?? "room"}`} />
          <p className="text-xs text-fg-muted">This link is signed and expires shortly; reload the page for a fresh one.</p>
        </Dialog>
      )}
    </>
  );
}

function HashCell({ hash }: { hash: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(hash);
      toast.success("Audit hash copied");
    } catch {
      toast.error("Couldn't copy to the clipboard");
    }
  };
  return (
    <button
      type="button"
      onClick={() => void copy()}
      title={`${hash}\nClick to copy`}
      aria-label="Copy audit hash"
      className="inline-flex items-center gap-1.5 rounded-md bg-surface-muted px-2 py-1 font-mono text-xs text-fg-muted transition-colors hover:text-fg"
    >
      {shortHash(hash)}
      <Copy className="size-3.5" aria-hidden />
    </button>
  );
}

/** Thumbnail that shows an icon instead of the browser's broken-image glyph if the photo can't load. */
function PhotoThumb({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="flex size-full items-center justify-center bg-surface-muted text-fg-muted" title="Photo unavailable">
        <ImageOff className="size-4" aria-hidden />
      </span>
    );
  }
  return <img src={src} alt="" loading="lazy" className="size-full object-cover" onError={() => setFailed(true)} />;
}

function ProofPhoto({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg bg-surface-muted px-4 py-12 text-center text-sm text-fg-muted">
        <ImageOff className="size-6" aria-hidden />
        The photo couldn&apos;t be loaded. Its link may have expired: reload the page and try again.
      </div>
    );
  }
  return <img src={src} alt={alt} className="max-h-[70vh] w-full rounded-lg object-contain" onError={() => setFailed(true)} />;
}
