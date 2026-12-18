import type { MyRoom } from "@/api/schemas";
import type { DisplayStatus } from "@/features/rooms/room-status";

/**
 * Overdue alerts scheduled on the phone itself. Used when remote push isn't available
 * (Expo Go on Android, or no EAS project yet): the phone already knows today's windows.
 */

export const LOCAL_ALERT_PREFIX = "overdue:";

/** Fire just after the window closes, when the server also starts calling it overdue. */
const AFTER_WINDOW_MS = 60_000;

export interface LocalAlert {
  id: string;
  at: Date;
  title: string;
  body: string;
  roomId: string;
}

/** One alert per window that hasn't closed yet and isn't cleaned (or scanned offline). */
export function planLocalAlerts(
  rooms: readonly (MyRoom & { displayStatus: DisplayStatus })[],
  now: Date,
): LocalAlert[] {
  return rooms.flatMap((room) => {
    if (room.displayStatus !== "upcoming" && room.displayStatus !== "due")
      return [];
    const at = Date.parse(room.windowEndsAt) + AFTER_WINDOW_MS;
    if (Number.isNaN(at) || at <= now.getTime()) return [];
    return [
      {
        id: `${LOCAL_ALERT_PREFIX}${room.scheduleId}:${room.windowEndsAt}`,
        at: new Date(at),
        title: `${room.room.name} is overdue`,
        body: `The ${room.window.start}–${room.window.end} window closed without a scan. Scan the room's QR code when you clean it.`,
        roomId: room.room.id,
      },
    ];
  });
}

/** What to change on the phone: alerts to cancel (gone or no longer needed) and to add. */
export function diffAlerts(
  scheduledIds: readonly string[],
  planned: readonly LocalAlert[],
): { cancel: string[]; add: LocalAlert[] } {
  const plannedIds = new Set(planned.map((alert) => alert.id));
  const existing = new Set(scheduledIds);
  return {
    cancel: scheduledIds.filter(
      (id) => id.startsWith(LOCAL_ALERT_PREFIX) && !plannedIds.has(id),
    ),
    add: planned.filter((alert) => !existing.has(alert.id)),
  };
}
