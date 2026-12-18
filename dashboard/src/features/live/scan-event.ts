import { z } from "zod";
import type { PersonRef, Room } from "@/api/schemas";
import { formatTime } from "@/lib/format";

/** The columns of a `scans` row as Realtime sends them; only what the feed needs. */
export const scanInsertSchema = z.object({
  id: z.string(),
  room_id: z.string(),
  user_id: z.string(),
  scanned_at: z.string(),
});

export type ScanInsert = z.infer<typeof scanInsertSchema>;

/** Toast text for a new scan, using names already in the cache when there are any. */
export function describeScan(
  scan: ScanInsert,
  rooms: readonly Pick<Room, "id" | "name">[] | undefined,
  staff: readonly PersonRef[] | undefined,
  timeZone: string,
): { title: string; description: string } {
  const room = rooms?.find((item) => item.id === scan.room_id);
  const person = staff?.find((item) => item.id === scan.user_id);
  return {
    title: room === undefined ? "New cleaning recorded" : `${room.name} cleaned`,
    description: `${person?.name ?? "Scanned"} at ${formatTime(scan.scanned_at, timeZone)}`,
  };
}
