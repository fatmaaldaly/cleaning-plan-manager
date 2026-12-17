import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

type KpiTone = "brand" | "overdue" | "due" | "info";

const ICON_TONES: Record<KpiTone, string> = {
  brand: "bg-brand-soft text-brand",
  overdue: "bg-overdue-soft text-overdue",
  due: "bg-due-soft text-due",
  info: "bg-info-soft text-info",
};

export function KpiCard({
  label,
  value,
  suffix,
  detail,
  icon: Icon,
  tone = "brand",
  children,
}: {
  label: string;
  value: number;
  suffix?: string;
  detail?: ReactNode;
  icon: LucideIcon;
  tone?: KpiTone;
  children?: ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="text-sm font-medium text-fg-muted">{label}</div>
        <span className={cn("flex size-9 items-center justify-center rounded-lg", ICON_TONES[tone])}>
          <Icon className="size-[18px]" aria-hidden />
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="text-3xl font-bold tracking-tight text-fg tabular-nums">{value}</span>
        {suffix === undefined ? null : <span className="text-sm font-medium text-fg-muted">{suffix}</span>}
      </div>
      {detail === undefined ? null : <div className="mt-1 text-sm text-fg-muted">{detail}</div>}
      {children}
    </Card>
  );
}

export function KpiCardSkeleton() {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="size-9 rounded-lg" />
      </div>
      <Skeleton className="mt-3 h-8 w-20" />
      <Skeleton className="mt-2 h-4 w-36" />
    </Card>
  );
}

/** Thin progress bar; `value` from 0 to 1. */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const percent = Math.round(Math.min(Math.max(value, 0), 1) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="mt-4 h-2 overflow-hidden rounded-full bg-surface-muted"
    >
      <div className="h-full rounded-full bg-done transition-[width] duration-500" style={{ width: `${percent}%` }} />
    </div>
  );
}
