import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/cn";

const PLATE_SIZES = {
  sm: "size-8 text-sm",
  md: "size-10 text-base",
  lg: "size-16 text-2xl",
} as const;

/**
 * The floor number set like a door sign. The same plate appears on the mobile room cards,
 * every room list here and the printed QR sheet, so staff see one sign everywhere.
 */
export function FloorPlate({ floor, size = "md", className }: { floor: number; size?: keyof typeof PLATE_SIZES; className?: string }) {
  return (
    <span
      role="img"
      aria-label={`Floor ${floor}`}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-plate bg-brand font-display font-bold text-on-brand tabular-nums",
        PLATE_SIZES[size],
        className,
      )}
    >
      {floor}
    </span>
  );
}

/** Floor plate + room name (linked to the room when `to` is given) + an optional second line. */
export function RoomPlate({
  name,
  floor,
  detail,
  to,
  size = "sm",
  className,
}: {
  name: string;
  floor: number;
  detail?: ReactNode;
  to?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const nameClasses = cn("block truncate font-display font-bold text-fg", size === "md" ? "text-base" : "text-sm");
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <FloorPlate floor={floor} size={size} />
      <div className="min-w-0">
        {to === undefined ? (
          <span className={nameClasses}>{name}</span>
        ) : (
          <Link to={to} className={cn(nameClasses, "hover:underline")}>
            {name}
          </Link>
        )}
        {detail === undefined ? null : <div className="truncate text-xs text-fg-muted">{detail}</div>}
      </div>
    </div>
  );
}
