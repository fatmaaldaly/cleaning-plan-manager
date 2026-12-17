import type { LucideIcon } from "lucide-react";
import { CalendarClock, CircleAlert, CircleCheck, CircleX, Clock } from "lucide-react";
import type { ReactNode } from "react";
import type { CleaningStatus } from "@/api/schemas";
import { cn } from "@/lib/cn";

export type Tone = "done" | "due" | "overdue" | "upcoming" | "info" | "neutral" | "brand";

const TONES: Record<Tone, string> = {
  done: "bg-done-soft text-done",
  due: "bg-due-soft text-due",
  overdue: "bg-overdue-soft text-overdue",
  upcoming: "bg-upcoming-soft text-upcoming",
  info: "bg-info-soft text-info",
  neutral: "bg-surface-muted text-fg-muted",
  brand: "bg-brand-soft text-brand",
};

export function Badge({
  tone = "neutral",
  icon: Icon,
  children,
  className,
}: {
  tone?: Tone;
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {Icon === undefined ? null : <Icon className="size-3.5" aria-hidden />}
      {children}
    </span>
  );
}

const STATUS: Record<CleaningStatus, { tone: Tone; label: string; icon: LucideIcon }> = {
  done: { tone: "done", label: "Done", icon: CircleCheck },
  due: { tone: "due", label: "Due now", icon: Clock },
  overdue: { tone: "overdue", label: "Overdue", icon: CircleAlert },
  missed: { tone: "overdue", label: "Missed", icon: CircleX },
  upcoming: { tone: "upcoming", label: "Upcoming", icon: CalendarClock },
};

export function StatusBadge({ status }: { status: CleaningStatus }) {
  const meta = STATUS[status];
  return (
    <Badge tone={meta.tone} icon={meta.icon}>
      {meta.label}
    </Badge>
  );
}
