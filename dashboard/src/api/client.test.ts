import { describe, expect, it } from "vitest";
import { fileNameFrom, toQuery } from "./client";

describe("toQuery", () => {
  it("skips empty and undefined values", () => {
    expect(toQuery({ roomId: "r1", userId: "", from: undefined, page: 2, csv: false })).toBe("?roomId=r1&page=2&csv=false");
    expect(toQuery({ roomId: "" })).toBe("");
  });

  it("encodes values", () => {
    expect(toQuery({ q: "a&b c" })).toBe("?q=a%26b+c");
  });
});

describe("fileNameFrom", () => {
  it("prefers the UTF-8 filename", () => {
    expect(fileNameFrom(`attachment; filename="proof.pdf"; filename*=UTF-8''proof%20trail.pdf`)).toBe("proof trail.pdf");
  });

  it("reads quoted and bare filenames", () => {
    expect(fileNameFrom(`attachment; filename="proof-2026-12-17.csv"`)).toBe("proof-2026-12-17.csv");
    expect(fileNameFrom("attachment; filename=proof.csv")).toBe("proof.csv");
  });

  it("returns null without a filename", () => {
    expect(fileNameFrom(null)).toBeNull();
    expect(fileNameFrom("inline")).toBeNull();
  });
});
