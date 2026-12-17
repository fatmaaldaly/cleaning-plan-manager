import { describe, expect, it } from "vitest";
import type { CleaningStatus, MyRoom } from "@/api/schemas";
import { compareRooms, displayStatus, matchesStatusFilter, type LocalScanLike } from "@/features/rooms/room-status";

function room(status: CleaningStatus, overrides: Partial<MyRoom> = {}): MyRoom {
  return {
    scheduleId: "schedule-1",
    room: { id: "room-1", name: "Lobby", floor: 1 },
    window: { start: "08:00", end: "10:00" },
    windowStartsAt: "2026-12-17T06:00:00.000Z",
    windowEndsAt: "2026-12-17T08:00:00.000Z",
    status,
    scan: null,
    ...overrides,
  };
}

const local = (overrides: Partial<LocalScanLike> = {}): LocalScanLike => ({
  roomId: "room-1",
  scannedAt: "2026-12-17T07:00:00.000Z",
  state: "pending",
  ...overrides,
});

describe("displayStatus", () => {
  it("uses the server status when nothing was scanned on this phone", () => {
    expect(displayStatus(room("due"), [])).toBe("due");
    expect(displayStatus(room("overdue"), [])).toBe("overdue");
  });

  it("shows pending sync for a room scanned offline inside its window", () => {
    expect(displayStatus(room("due"), [local()])).toBe("pending");
    expect(displayStatus(room("overdue"), [local()])).toBe("pending");
  });

  it("shows done once the local scan has synced, before the list is refetched", () => {
    expect(displayStatus(room("due"), [local({ state: "synced" })])).toBe("done");
  });

  it("ignores rejected scans, other rooms and scans outside the window", () => {
    expect(displayStatus(room("due"), [local({ state: "rejected" })])).toBe("due");
    expect(displayStatus(room("due"), [local({ roomId: "room-2" })])).toBe("due");
    expect(displayStatus(room("due"), [local({ scannedAt: "2026-12-17T09:00:00.000Z" })])).toBe("due");
    expect(displayStatus(room("due"), [local({ roomId: null })])).toBe("due");
  });

  it("never downgrades a room the server already counts as done", () => {
    expect(displayStatus(room("done"), [local({ state: "rejected" })])).toBe("done");
  });
});

describe("compareRooms", () => {
  it("puts what needs action first, then orders by window start", () => {
    const rooms = [
      { status: "done" as const, windowStartsAt: "a" },
      { status: "upcoming" as const, windowStartsAt: "b" },
      { status: "due" as const, windowStartsAt: "c" },
      { status: "overdue" as const, windowStartsAt: "d" },
      { status: "pending" as const, windowStartsAt: "e" },
      { status: "due" as const, windowStartsAt: "a" },
    ];
    expect(rooms.sort(compareRooms).map((r) => `${r.status}:${r.windowStartsAt}`)).toEqual([
      "overdue:d",
      "due:a",
      "due:c",
      "pending:e",
      "upcoming:b",
      "done:a",
    ]);
  });
});

describe("matchesStatusFilter", () => {
  it("groups statuses into the filter tabs", () => {
    expect(matchesStatusFilter("upcoming", "due")).toBe(true);
    expect(matchesStatusFilter("pending", "due")).toBe(true);
    expect(matchesStatusFilter("missed", "overdue")).toBe(true);
    expect(matchesStatusFilter("done", "due")).toBe(false);
    expect(matchesStatusFilter("missed", "all")).toBe(true);
  });
});
