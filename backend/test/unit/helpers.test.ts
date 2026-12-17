import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "../../src/lib/csv.js";
import { fromDbError } from "../../src/lib/db-errors.js";
import { detectImageType } from "../../src/lib/image.js";
import { generateQrToken } from "../../src/modules/rooms/service.js";
import { scheduleShapeProblems } from "../../src/modules/schedules/schemas.js";
import { checklistSchema } from "../../src/schemas/common.js";

describe("csv", () => {
  it("quotes cells with commas, quotes and newlines", () => {
    expect(csvCell('Room "A", east')).toBe('"Room ""A"", east"');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(3)).toBe("3");
  });

  it("neutralises spreadsheet formulas (CSV injection)", () => {
    expect(csvCell("=HYPERLINK(\"http://evil\")")).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell(-5)).toBe("-5"); // real numbers are left alone
  });

  it("writes a BOM, a header and CRLF line endings", () => {
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("﻿a,b\r\n1,x\r\n");
  });
});

describe("detectImageType", () => {
  it("recognises JPEG, PNG and WebP by their magic bytes", () => {
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]))?.extension).toBe("jpg");
    expect(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]))?.extension).toBe("png");
    expect(detectImageType(Buffer.from("RIFF\x00\x00\x00\x00WEBPVP8 ", "latin1"))?.extension).toBe("webp");
  });

  it("rejects anything else, whatever the file is called", () => {
    expect(detectImageType(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
    expect(detectImageType(Buffer.from("%PDF-1.7"))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
  });
});

describe("fromDbError", () => {
  it("passes through messages from our own SQL functions", () => {
    const error = fromDbError({ code: "CP403", message: "You are not assigned to this room" });
    expect(error.statusCode).toBe(403);
    expect(error.message).toBe("You are not assigned to this room");
  });

  it("hides database internals behind generic messages", () => {
    const error = fromDbError({ code: "23505", message: 'duplicate key value violates unique constraint "rooms_pkey"' });
    expect(error.statusCode).toBe(409);
    expect(error.message).not.toContain("rooms_pkey");
  });

  it("treats unknown codes as server errors", () => {
    expect(fromDbError({ code: "XX000", message: "boom" }).statusCode).toBe(500);
  });
});

describe("validation rules", () => {
  it("generates 32-character URL-safe QR tokens", () => {
    const token = generateQrToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(generateQrToken()).not.toBe(token);
  });

  it("checks schedule frequency, weekday and window", () => {
    expect(scheduleShapeProblems({ frequency: "daily", weekday: null, windowStart: "07:00", windowEnd: "09:00" })).toEqual([]);
    expect(scheduleShapeProblems({ frequency: "weekly", weekday: null, windowStart: "07:00", windowEnd: "09:00" })).toHaveLength(1);
    expect(scheduleShapeProblems({ frequency: "daily", weekday: 3, windowStart: "07:00", windowEnd: "09:00" })).toHaveLength(1);
    expect(scheduleShapeProblems({ frequency: "daily", weekday: null, windowStart: "09:00", windowEnd: "09:00" })).toHaveLength(1);
  });

  it("accepts only known, unique checklist items", () => {
    expect(checklistSchema.safeParse(["floors_mopped", "bins_emptied"]).success).toBe(true);
    expect(checklistSchema.safeParse(["floors_mopped", "floors_mopped"]).success).toBe(false);
    expect(checklistSchema.safeParse(["polish_the_ceiling"]).success).toBe(false);
  });
});
