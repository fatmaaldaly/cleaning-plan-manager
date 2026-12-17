import { describe, expect, it } from "vitest";
import { addDays, checklistLabel, formatDuration, formatTime, frequencyLabel, initials, todayIn } from "./format";

describe("todayIn", () => {
  it("uses the calendar date of the given time zone, not UTC", () => {
    // 23:30 UTC on 16 Dec is already 01:30 on 17 Dec in Cairo (UTC+2).
    const now = new Date("2026-12-16T23:30:00Z");
    expect(todayIn("Africa/Cairo", now)).toBe("2026-12-17");
    expect(todayIn("UTC", now)).toBe("2026-12-16");
  });
});

describe("addDays", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-17", -6)).toBe("2026-12-11");
  });
});

describe("formatTime", () => {
  it("shows the time in the given zone", () => {
    expect(formatTime("2026-12-17T05:30:00Z", "Africa/Cairo")).toBe("07:30");
  });
});

describe("formatDuration", () => {
  it.each([
    [-5, "0 s"],
    [45, "45 s"],
    [720, "12 min"],
    [3600, "1 h"],
    [3 * 3600 + 5 * 60, "3 h 5 min"],
    [2 * 86400, "2 d"],
    [2 * 86400 + 4 * 3600, "2 d 4 h"],
  ])("%i seconds → %s", (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe("labels", () => {
  it("names the weekday of weekly schedules", () => {
    expect(frequencyLabel("weekly", 1)).toBe("Every Monday");
    expect(frequencyLabel("weekly", 7)).toBe("Every Sunday");
    expect(frequencyLabel("weekdays", null)).toBe("Working days (Sun–Thu)");
    expect(frequencyLabel("daily", 3)).toBe("Every day");
  });

  it("falls back to a readable checklist key", () => {
    expect(checklistLabel("bins_emptied")).toBe("Bins emptied");
    expect(checklistLabel("windows_open")).toBe("windows open");
  });

  it("builds initials from first and last names", () => {
    expect(initials("Mona Adel Hassan")).toBe("MH");
    expect(initials("  admin ")).toBe("A");
    expect(initials("")).toBe("?");
  });
});
