import type { CleaningStatus, MyRoom } from "@/api/schemas";

/** The minimum a local scan needs for status merging (keeps this module free of RN imports). */
export interface LocalScanLike {
  roomId: string | null;
  scannedAt: string;
  state: "pending" | "synced" | "rejected";
}

export type DisplayStatus = CleaningStatus | "pending";

/**
 * The server's status, corrected by scans made on this device that the server may not
 * know about yet: a room scanned offline shows "pending sync" instead of "due"/"overdue",
 * and one synced since the list was fetched shows "done".
 */
export function displayStatus(room: MyRoom, localScans: readonly LocalScanLike[]): DisplayStatus {
  if (room.status === "done") return "done";

  const start = Date.parse(room.windowStartsAt);
  const end = Date.parse(room.windowEndsAt);
  const inWindow = localScans.filter((scan) => {
    const at = Date.parse(scan.scannedAt);
    return scan.roomId === room.room.id && at >= start && at <= end;
  });

  if (inWindow.some((scan) => scan.state === "synced")) return "done";
  if (inWindow.some((scan) => scan.state === "pending")) return "pending";
  return room.status;
}

/** Order for the list: what needs action first. */
const PRIORITY: Record<DisplayStatus, number> = {
  overdue: 0,
  due: 1,
  pending: 2,
  upcoming: 3,
  missed: 4,
  done: 5,
};

export function compareRooms(
  a: { status: DisplayStatus; windowStartsAt: string },
  b: { status: DisplayStatus; windowStartsAt: string },
): number {
  return PRIORITY[a.status] - PRIORITY[b.status] || a.windowStartsAt.localeCompare(b.windowStartsAt);
}

export type StatusFilter = "all" | "due" | "overdue" | "done";

/** Filter tabs: "Due" includes upcoming and pending-sync rooms (still to be confirmed). */
export function matchesStatusFilter(status: DisplayStatus, filter: StatusFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "due":
      return status === "due" || status === "upcoming" || status === "pending";
    case "overdue":
      return status === "overdue" || status === "missed";
    case "done":
      return status === "done";
  }
}
