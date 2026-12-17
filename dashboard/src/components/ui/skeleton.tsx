import { cn } from "@/lib/cn";

/** Pulsing placeholder block shown while content loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-surface-muted", className)} />;
}

/** Placeholder rows for a table or list; `plate` starts each row with a room plate, like the real rows. */
export function TableSkeleton({ rows = 6, columns = 5, plate = false }: { rows?: number; columns?: number; plate?: boolean }) {
  return (
    <div role="status" aria-label="Loading" className="divide-y divide-line">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex items-center gap-4 px-5 py-3">
          {plate ? (
            <div className="flex w-1/4 min-w-40 items-center gap-3">
              <Skeleton className="size-8 shrink-0 rounded-plate" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ) : null}
          {Array.from({ length: plate ? columns - 1 : columns }, (_, column) => (
            <Skeleton key={column} className={cn("h-4", !plate && column === 0 ? "w-1/4" : "flex-1")} />
          ))}
        </div>
      ))}
    </div>
  );
}
