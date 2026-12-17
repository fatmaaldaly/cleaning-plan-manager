import type { LucideIcon } from "lucide-react";
import { CloudOff, RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import { errorMessage } from "@/api/errors";
import { cn } from "@/lib/cn";
import { Button } from "./button";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  tone = "neutral",
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  tone?: "neutral" | "danger";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <div
        className={cn(
          "mb-4 flex size-12 items-center justify-center rounded-full",
          tone === "danger" ? "bg-danger-soft text-danger" : "bg-brand-soft text-brand",
        )}
      >
        <Icon className="size-6" aria-hidden />
      </div>
      <h3 className="text-base font-semibold text-fg">{title}</h3>
      {description === undefined ? null : <p className="mt-1 max-w-sm text-sm text-fg-muted">{description}</p>}
      {action === undefined ? null : <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  return (
    <EmptyState
      icon={CloudOff}
      tone="danger"
      title="Couldn't load this"
      description={errorMessage(error)}
      className={className}
      action={
        onRetry === undefined ? undefined : (
          <Button variant="secondary" icon={RotateCw} onClick={onRetry}>
            Try again
          </Button>
        )
      }
    />
  );
}
