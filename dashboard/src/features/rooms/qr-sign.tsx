import { FloorPlate } from "@/components/ui/room-plate";
import { cn } from "@/lib/cn";
import { RoomQr } from "./room-qr";

/**
 * The sign fixed at a room's door: QR code, then the floor plate and room name the staff
 * see on their phone. Always light, so it matches what comes out of the printer.
 */
export function QrSign({
  room,
  size = "md",
  className,
}: {
  room: { id: string; name: string; floor: number; qrToken: string };
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <article
      className={cn(
        "theme-light flex break-inside-avoid flex-col rounded-xl border border-line bg-surface text-fg print:rounded-none print:border-2 print:border-dashed",
        size === "lg" ? "gap-6 p-8" : "gap-4 p-5",
        className,
      )}
    >
      <RoomQr roomId={room.id} qrToken={room.qrToken} roomName={room.name} className="mx-auto max-w-72 rounded-none" />
      <div className="flex items-center gap-4 border-t border-line pt-4">
        <FloorPlate floor={room.floor} size={size === "lg" ? "lg" : "md"} />
        <div className="min-w-0">
          <h2 className={cn("font-display leading-tight font-bold", size === "lg" ? "text-2xl" : "text-lg")}>{room.name}</h2>
          <p className="text-sm text-fg-muted">Floor {room.floor}</p>
        </div>
      </div>
      {size === "lg" ? (
        <p className="text-sm text-fg-muted">
          Scan this code with the Cleaning Plan app when you arrive. A cleaning only counts once the code is scanned.
        </p>
      ) : null}
    </article>
  );
}
