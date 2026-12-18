import { cn } from "@/lib/cn";
import { useLive } from "./live-context";

const LABELS = {
  connecting: { text: "Connecting", title: "Connecting to the live scan feed" },
  live: { text: "Live", title: "New scans appear here as they happen" },
  offline: { text: "Live updates paused", title: "Can't reach the live feed; refresh to load new scans" },
} as const;

/** Small status pill for the Realtime scan feed. Renders nothing when the feed isn't configured. */
export function LiveIndicator({ className }: { className?: string }) {
  const { status } = useLive();
  if (status === "disabled") return null;
  const label = LABELS[status];

  return (
    <span
      role="status"
      title={label.title}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-xs font-bold whitespace-nowrap",
        status === "live" ? "bg-brand-soft text-brand" : "bg-info-soft text-info",
        className,
      )}
    >
      <span className="relative flex size-2" aria-hidden>
        {status === "live" ? (
          <span className="absolute inline-flex size-full rounded-full bg-brand opacity-60 motion-safe:animate-ping" />
        ) : null}
        <span className={cn("relative inline-flex size-2 rounded-full", status === "live" ? "bg-brand" : "bg-info")} />
      </span>
      {label.text}
    </span>
  );
}
