import type { ReactNode } from "react";

/** Title block at the top of each page. */
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow === undefined ? null : (
          <div className="mb-1 text-xs font-semibold tracking-wide text-fg-muted uppercase">{eyebrow}</div>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-fg">{title}</h1>
        {description === undefined ? null : <p className="mt-1 text-sm text-fg-muted">{description}</p>}
      </div>
      {actions === undefined ? null : <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
