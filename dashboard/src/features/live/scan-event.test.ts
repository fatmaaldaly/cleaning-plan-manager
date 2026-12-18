import { describe, expect, it } from "vitest";
import { describeScan, scanInsertSchema } from "./scan-event";

const scan = {
  id: "s1",
  room_id: "r1",
  user_id: "u1",
  scanned_at: "2026-12-17T08:05:00.000Z",
};

describe("describeScan", () => {
  it("names the room and staff member when they are cached", () => {
    expect(describeScan(scan, [{ id: "r1", name: "Dining Hall" }], [{ id: "u1", name: "Omar Farouk" }], "Africa/Cairo")).toEqual({
      title: "Dining Hall cleaned",
      description: "Omar Farouk at 10:05",
    });
  });

  it("falls back to neutral text when nothing is cached", () => {
    expect(describeScan(scan, undefined, undefined, "Africa/Cairo")).toEqual({
      title: "New cleaning recorded",
      description: "Scanned at 10:05",
    });
  });
});

describe("scanInsertSchema", () => {
  it("rejects a payload without the scan columns", () => {
    expect(scanInsertSchema.safeParse({}).success).toBe(false);
  });

  it("accepts a full scans row and keeps only what the feed uses", () => {
    expect(scanInsertSchema.parse({ ...scan, checklist: [], photo_url: null })).toEqual(scan);
  });
});
