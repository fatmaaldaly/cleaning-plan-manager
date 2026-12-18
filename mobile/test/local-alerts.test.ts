import { describe, expect, it } from "vitest";
import type { MyRoom } from "@/api/schemas";
import { diffAlerts, LOCAL_ALERT_PREFIX, planLocalAlerts } from "@/features/notifications/local-alerts";
import type { DisplayStatus } from "@/features/rooms/room-status";

const now = new Date("2026-12-17T10:00:00.000Z");

const room = (displayStatus: DisplayStatus, overrides: Partial<MyRoom> = {}): MyRoom & { displayStatus: DisplayStatus } => ({
  scheduleId: "schedule-1",
  room: { id: "room-1", name: "Main Kitchen", floor: 1 },
  window: { start: "13:00", end: "15:00" },
  windowStartsAt: "2026-12-17T11:00:00.000Z",
  windowEndsAt: "2026-12-17T13:00:00.000Z",
  status: displayStatus === "pending" ? "due" : displayStatus,
  scan: null,
  ...overrides,
  displayStatus,
});

describe("planLocalAlerts", () => {
  it("schedules an alert one minute after an open window closes", () => {
    const [alert] = planLocalAlerts([room("upcoming")], now);
    expect(alert).toMatchObject({
      id: `${LOCAL_ALERT_PREFIX}schedule-1:2026-12-17T13:00:00.000Z`,
      title: "Main Kitchen is overdue",
      roomId: "room-1",
    });
    expect(alert?.at.toISOString()).toBe("2026-12-17T13:01:00.000Z");
    expect(alert?.body).toContain("13:00–15:00");
  });

  it("skips rooms that are cleaned, scanned offline or already past", () => {
    expect(planLocalAlerts([room("done"), room("pending"), room("overdue"), room("missed")], now)).toEqual([]);
    expect(planLocalAlerts([room("due", { windowEndsAt: "2026-12-17T09:00:00.000Z" })], now)).toEqual([]);
  });
});

describe("diffAlerts", () => {
  const planned = planLocalAlerts([room("due")], now);
  const plannedId = planned[0]?.id ?? "";

  it("adds new alerts and leaves ones already scheduled", () => {
    expect(diffAlerts([], planned)).toEqual({ cancel: [], add: planned });
    expect(diffAlerts([plannedId], planned)).toEqual({ cancel: [], add: [] });
  });

  it("cancels its own alerts that are no longer needed, and nothing else", () => {
    expect(diffAlerts([`${LOCAL_ALERT_PREFIX}old`, "someone-elses"], planned)).toEqual({
      cancel: [`${LOCAL_ALERT_PREFIX}old`],
      add: planned,
    });
  });
});
