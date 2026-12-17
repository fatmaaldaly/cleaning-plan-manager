import type { LucideIcon } from "lucide-react";
import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { buttonClasses, type ButtonVariant } from "./styles";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  icon?: LucideIcon;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled === true || loading}
      aria-busy={loading || undefined}
      className={cn(buttonClasses(variant, size), className)}
      {...props}
    >
      {loading ? (
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
      ) : Icon === undefined ? null : (
        <Icon className="size-4" aria-hidden />
      )}
      {children}
    </button>
  );
}

/** Square icon-only button; `label` is read by screen readers and shown as a tooltip. */
export function IconButton({
  icon: Icon,
  label,
  className,
  ...props
}: Omit<ButtonProps, "icon" | "children"> & { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-md text-fg-muted transition-colors",
        "hover:bg-surface-muted hover:text-fg disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <Icon className="size-[18px]" aria-hidden />
    </button>
  );
}
