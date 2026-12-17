import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

/** Single-select segmented control, used for tabs and small filters. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("inline-flex rounded-lg bg-surface-muted p-1", className)}>
      {options.map(({ value: optionValue, label: optionLabel, icon: Icon, count }) => {
        const selected = optionValue === value;
        return (
          <button
            key={optionValue}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(optionValue)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-bold transition-colors",
              selected ? "bg-surface text-fg ring-1 ring-line" : "text-fg-muted hover:text-fg",
            )}
          >
            {Icon === undefined ? null : <Icon className="size-4" aria-hidden />}
            {optionLabel}
            {count === undefined ? null : (
              <span
                className={cn(
                  "rounded-sm px-1.5 text-xs font-bold tabular-nums",
                  selected ? "bg-brand-soft text-brand" : "bg-surface text-fg-muted",
                )}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
