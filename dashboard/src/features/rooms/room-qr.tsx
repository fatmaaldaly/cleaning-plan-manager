import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { roomQrDataUrl } from "@/lib/qr";
import { cn } from "@/lib/cn";

/** Renders a room's QR code as an image (generated in the browser; the token never leaves it). */
export function RoomQr({
  roomId,
  qrToken,
  roomName,
  className,
}: {
  roomId: string;
  qrToken: string;
  roomName: string;
  className?: string;
}) {
  const [result, setResult] = useState<{ key: string; url: string | null } | null>(null);
  const key = `${roomId}:${qrToken}`;

  useEffect(() => {
    let cancelled = false;
    roomQrDataUrl(roomId, qrToken)
      .then((url) => {
        if (cancelled) return;
        setResult({ key, url });
      })
      .catch(() => {
        if (!cancelled) setResult({ key, url: null });
      });
    return () => {
      cancelled = true;
    };
  }, [roomId, qrToken, key]);

  if (result === null || result.key !== key) return <Skeleton className={cn("aspect-square w-full rounded-lg", className)} />;
  if (result.url === null) {
    return (
      <div className={cn("flex aspect-square w-full items-center justify-center rounded-lg bg-surface-muted text-sm text-fg-muted", className)}>
        Couldn&apos;t draw the QR code
      </div>
    );
  }
  return (
    <img
      src={result.url}
      alt={`QR code for ${roomName}`}
      className={cn("aspect-square w-full rounded-lg bg-white [image-rendering:pixelated]", className)}
    />
  );
}
