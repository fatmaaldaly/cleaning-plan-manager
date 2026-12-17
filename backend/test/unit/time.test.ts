import { describe, expect, it } from "vitest";
import {
  addDays,
  dateInZone,
  daysBetween,
  isValidTimeZone,
  localDayRange,
  timeInZone,
  toHourMinute,
  zonedTimeToUtc,
} from "../../src/lib/time.js";

const CAIRO = "Africa/Cairo";

describe("time helpers", () => {
  it("converts Cairo winter time (UTC+2) to UTC", () => {
    expect(zonedTimeToUtc("2026-12-17", "07:30", CAIRO).toISOString()).toBe("2026-12-17T05:30:00.000Z");
  });

  it("converts Cairo summer time (UTC+3, daylight saving) to UTC", () => {
    expect(zonedTimeToUtc("2026-07-01", "07:30", CAIRO).toISOString()).toBe("2026-07-01T04:30:00.000Z");
  });

  it("formats an instant as a local date and time", () => {
    const instant = new Date("2026-12-17T22:30:00Z"); // 00:30 the next day in Cairo
    expect(dateInZone(instant, CAIRO)).toBe("2026-12-18");
    expect(timeInZone(instant, CAIRO)).toBe("00:30");
  });

  it("builds a UTC range covering whole local days", () => {
    const { start, end } = localDayRange("2026-12-10", "2026-12-16", CAIRO);
    expect(start.toISOString()).toBe("2026-12-09T22:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-16T22:00:00.000Z");
  });

  it("does date arithmetic across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-12-10", "2026-12-17")).toBe(7);
  });

  it("validates time zones and trims Postgres times", () => {
    expect(isValidTimeZone(CAIRO)).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(toHourMinute("07:05:00")).toBe("07:05");
  });
});
