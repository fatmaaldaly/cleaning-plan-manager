import { cn } from "@/lib/cn";

/** Shared class names, for links and native controls styled like the UI components. */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand text-on-brand hover:bg-brand-hover",
  secondary: "border border-line bg-surface text-fg hover:bg-surface-muted",
  ghost: "text-fg-muted hover:bg-surface-muted hover:text-fg",
  danger: "bg-danger-soft text-danger hover:bg-danger hover:text-white",
};

export function buttonClasses(variant: ButtonVariant = "primary", size: "sm" | "md" = "md"): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-bold whitespace-nowrap transition-[color,background-color,transform] active:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-50",
    size === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm",
    BUTTON_VARIANTS[variant],
  );
}

export const controlClasses = cn(
  "h-10 w-full rounded-sm border border-line bg-surface px-3 text-sm text-fg transition-colors",
  "placeholder:text-fg-muted/70 hover:border-fg-muted/40",
  "focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20",
  "disabled:cursor-not-allowed disabled:opacity-60",
  "aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/20",
);

/** Table header row: small, muted, sentence case. */
export const tableHeadClasses = "border-b border-line bg-surface-muted/50 text-left text-xs font-bold text-fg-muted";
