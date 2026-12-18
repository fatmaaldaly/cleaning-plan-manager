import { describe, expect, it } from "vitest";
import type { ExpectedCleaning } from "../../src/lib/cleanings.js";
import { deadTokens, EXPO_PUSH_BATCH, EXPO_PUSH_URL, sendExpoPush, type PushMessage } from "../../src/modules/notifications/expo-push.js";
import { NOTIFY_WITHIN_MS, newlyOverdue, overdueMessages } from "../../src/modules/notifications/overdue-notifier.js";
import { expoPushTokenSchema } from "../../src/modules/notifications/schemas.js";

const now = new Date("2026-12-17T15:10:00.000Z");

const cleaning = (overrides: Partial<ExpectedCleaning> = {}): ExpectedCleaning => ({
  scheduleId: "schedule-1",
  room: { id: "room-1", name: "Main Kitchen", floor: 1 },
  assignee: { id: "user-1", name: "Omar Farouk" },
  frequency: "daily",
  date: "2026-12-17",
  window: { start: "15:00", end: "17:00" },
  windowStartsAt: "2026-12-17T13:00:00.000Z",
  windowEndsAt: "2026-12-17T15:00:00.000Z",
  status: "overdue",
  scan: null,
  ...overrides,
});

describe("newlyOverdue", () => {
  it("keeps overdue windows that closed within the notify period", () => {
    expect(newlyOverdue([cleaning()], now)).toHaveLength(1);
  });

  it("skips windows that closed long ago, so a restart doesn't flood phones", () => {
    const old = new Date(now.getTime() - NOTIFY_WITHIN_MS - 60_000).toISOString();
    expect(newlyOverdue([cleaning({ windowEndsAt: old })], now)).toEqual([]);
  });

  it("skips anything that isn't overdue", () => {
    expect(newlyOverdue([cleaning({ status: "done" }), cleaning({ status: "due" })], now)).toEqual([]);
  });
});

describe("overdueMessages", () => {
  it("sends one message per phone of the assigned staff member", () => {
    const messages = overdueMessages([cleaning()], new Map([["user-1", ["ExponentPushToken[a]", "ExponentPushToken[b]"]]]));
    expect(messages.map((message) => message.to)).toEqual(["ExponentPushToken[a]", "ExponentPushToken[b]"]);
    expect(messages[0]).toMatchObject({
      title: "Main Kitchen is overdue",
      channelId: "overdue",
      data: { type: "overdue", roomId: "room-1", scheduleId: "schedule-1", date: "2026-12-17" },
    });
    expect(messages[0]?.body).toContain("15:00–17:00");
  });

  it("sends nothing to staff without a registered phone", () => {
    expect(overdueMessages([cleaning()], new Map())).toEqual([]);
  });
});

describe("sendExpoPush", () => {
  const message = (index: number): PushMessage => ({ to: `ExponentPushToken[${index}]`, title: "t", body: "b" });

  it("posts in batches of 100 and returns the tickets in order", async () => {
    const calls: unknown[][] = [];
    const tickets = await sendExpoPush(
      Array.from({ length: EXPO_PUSH_BATCH + 1 }, (_, index) => message(index)),
      {
        fetch: (url, init) => {
          expect(url).toBe(EXPO_PUSH_URL);
          const batch = JSON.parse(init.body) as unknown[];
          calls.push(batch);
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({ data: batch.map((_, index) => ({ status: "ok", id: `r${calls.length}-${index}` })) }),
          });
        },
      },
    );
    expect(calls.map((batch) => batch.length)).toEqual([EXPO_PUSH_BATCH, 1]);
    expect(tickets).toHaveLength(EXPO_PUSH_BATCH + 1);
  });

  it("fails loudly when the push service rejects the request", async () => {
    await expect(
      sendExpoPush([message(1)], { fetch: () => Promise.resolve({ ok: false, status: 429, json: () => Promise.resolve({}) }) }),
    ).rejects.toThrow("429");
  });
});

describe("deadTokens", () => {
  it("returns the tokens Expo reports as no longer registered", () => {
    const messages: PushMessage[] = [
      { to: "ExponentPushToken[ok]", title: "t", body: "b" },
      { to: "ExponentPushToken[gone]", title: "t", body: "b" },
      { to: "ExponentPushToken[busy]", title: "t", body: "b" },
    ];
    expect(
      deadTokens(messages, [
        { status: "ok", id: "1" },
        { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } },
        { status: "error", message: "slow down", details: { error: "MessageRateExceeded" } },
      ]),
    ).toEqual(["ExponentPushToken[gone]"]);
  });
});

describe("expoPushTokenSchema", () => {
  it.each(["ExponentPushToken[abc123]", "ExpoPushToken[abc-123_x]"])("accepts %s", (token) => {
    expect(expoPushTokenSchema.safeParse(token).success).toBe(true);
  });

  it.each(["", "abc", "ExponentPushToken[]", "fcm:abc"])("rejects %j", (token) => {
    expect(expoPushTokenSchema.safeParse(token).success).toBe(false);
  });
});
