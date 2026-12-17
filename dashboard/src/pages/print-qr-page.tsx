import { ArrowLeft, Printer, QrCode } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state-views";
import { QrSign } from "@/features/rooms/qr-sign";
import { useRooms } from "@/features/rooms/use-rooms";

/**
 * Printable sheet of room QR codes: `?ids=a,b` for specific rooms, otherwise every active room.
 * Rendered outside the app layout so only the sheet prints.
 */
export function PrintQrPage() {
  const rooms = useRooms();
  const [params] = useSearchParams();
  const ids = params.get("ids")?.split(",").filter(Boolean) ?? null;

  const selected = (rooms.data ?? [])
    .filter((room) => (ids === null ? room.isActive : ids.includes(room.id)))
    .sort((a, b) => a.floor - b.floor || a.name.localeCompare(b.name));

  return (
    <div className="min-h-dvh bg-canvas print:bg-white">
      <div className="no-print sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <Link
            to={ids?.length === 1 ? `/rooms/${ids[0]}` : "/rooms"}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-fg-muted hover:text-fg"
          >
            <ArrowLeft className="size-4" aria-hidden /> Back
          </Link>
          <div className="text-sm text-fg-muted">
            {rooms.isPending ? "Loading…" : `${selected.length} QR code${selected.length === 1 ? "" : "s"}`}
          </div>
          <Button icon={Printer} onClick={() => window.print()} disabled={selected.length === 0}>
            Print
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-6 py-8 print:max-w-none print:p-0">
        {rooms.isPending ? (
          <div className="grid gap-6 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="space-y-4 rounded-xl border border-line bg-surface p-8">
                <Skeleton className="mx-auto aspect-square w-full max-w-72" />
                <div className="flex items-center gap-4 border-t border-line pt-4">
                  <Skeleton className="size-16 rounded-plate" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-6 w-2/3" />
                    <Skeleton className="h-4 w-1/4" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : rooms.isError ? (
          <ErrorState error={rooms.error} onRetry={() => void rooms.refetch()} />
        ) : selected.length === 0 ? (
          <EmptyState icon={QrCode} title="No rooms to print" description="There are no active rooms, or the selected rooms no longer exist." />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2 print:gap-8">
            {selected.map((room) => (
              <QrSign key={room.id} room={room} size="lg" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
