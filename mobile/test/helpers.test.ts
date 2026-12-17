import { describe, expect, it, vi } from "vitest";
import { ApiError, errorMessage, isPermanentError, NetworkError } from "@/api/errors";
import { emailSchema, fieldError, nameSchema, passwordSchema } from "@/features/auth/validation";
import { groupByDay } from "@/features/history/group-by-day";
import { formatDayLabel, formatRelative, greeting, initials } from "@/lib/format";

vi.mock("expo-secure-store", () => ({ AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0 }));
const { isExpired } = await import("@/auth/session-storage");

describe("isExpired", () => {
  const nowMs = Date.UTC(2026, 11, 17, 10, 0, 0);
  const nowSeconds = nowMs / 1000;

  it("is false before and true at or after the expiry second", () => {
    expect(isExpired(nowSeconds + 60, nowMs)).toBe(false);
    expect(isExpired(nowSeconds, nowMs)).toBe(true);
    expect(isExpired(nowSeconds - 1, nowMs)).toBe(true);
  });

  it("applies a safety margin", () => {
    expect(isExpired(nowSeconds + 30, nowMs, 60)).toBe(true);
  });
});

describe("errors", () => {
  it("classifies permanent errors", () => {
    expect(isPermanentError(new ApiError(404, "Not Found", "x"))).toBe(true);
    expect(isPermanentError(new ApiError(429, "Too Many Requests", "x"))).toBe(false);
    expect(isPermanentError(new ApiError(503, "Service Unavailable", "x"))).toBe(false);
    expect(isPermanentError(new NetworkError())).toBe(false);
  });

  it("produces a readable message for anything thrown", () => {
    expect(errorMessage(new ApiError(403, "Forbidden", "Not your room"))).toBe("Not your room");
    expect(errorMessage(new NetworkError())).toMatch(/offline/);
    expect(errorMessage("boom")).toMatch(/Something went wrong/);
  });
});

describe("auth validation", () => {
  it("mirrors the backend rules", () => {
    expect(fieldError(emailSchema, " staff@example.com ")).toBeNull();
    expect(fieldError(emailSchema, "nope")).toBe("Enter a valid email address");
    expect(fieldError(passwordSchema, "short")).toBe("Password must be at least 8 characters");
    expect(fieldError(passwordSchema, "long-enough")).toBeNull();
    expect(fieldError(nameSchema, "   ")).toBe("Name is required");
  });
});

describe("format", () => {
  const now = new Date(2026, 11, 17, 15, 0, 0);

  it("labels days relative to today", () => {
    expect(formatDayLabel(new Date(2026, 11, 17, 8).toISOString(), now)).toBe("Today");
    expect(formatDayLabel(new Date(2026, 11, 16, 23).toISOString(), now)).toBe("Yesterday");
    expect(formatDayLabel(new Date(2026, 11, 10, 9).toISOString(), now)).not.toMatch(/Today|Yesterday/);
  });

  it("formats recent times relatively", () => {
    expect(formatRelative(new Date(now.getTime() - 10_000).toISOString(), now)).toBe("just now");
    expect(formatRelative(new Date(now.getTime() - 5 * 60_000).toISOString(), now)).toBe("5 min ago");
    expect(formatRelative(new Date(now.getTime() - 2 * 3_600_000).toISOString(), now)).toBe("2 h ago");
  });

  it("greets by time of day", () => {
    expect(greeting(new Date(2026, 11, 17, 7))).toBe("Good morning");
    expect(greeting(new Date(2026, 11, 17, 13))).toBe("Good afternoon");
    expect(greeting(new Date(2026, 11, 17, 20))).toBe("Good evening");
  });

  it("builds initials", () => {
    expect(initials("Omar Farouk")).toBe("OF");
    expect(initials("  layla  ")).toBe("L");
    expect(initials("Mona Abdel Aziz")).toBe("MA");
    expect(initials("")).toBe("?");
  });
});

describe("groupByDay", () => {
  it("groups consecutive items under one heading", () => {
    const items = ["2026-12-17T09:00", "2026-12-17T08:00", "2026-12-16T18:00"];
    expect(groupByDay(items, (item) => item, (iso) => iso.slice(0, 10))).toEqual([
      { title: "2026-12-17", data: ["2026-12-17T09:00", "2026-12-17T08:00"] },
      { title: "2026-12-16", data: ["2026-12-16T18:00"] },
    ]);
  });
});
