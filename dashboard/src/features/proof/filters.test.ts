import { describe, expect, it } from "vitest";
import { readProofFilters, writeProofFilters } from "./filters";

const today = "2026-12-17";

describe("readProofFilters", () => {
  it("defaults to the scans tab and the last 7 days", () => {
    expect(readProofFilters(new URLSearchParams(), today)).toEqual({
      tab: "scans",
      roomId: "",
      userId: "",
      from: "2026-12-11",
      to: today,
      page: 1,
    });
  });

  it("ignores malformed dates, a reversed range and bad page numbers", () => {
    const filters = readProofFilters(new URLSearchParams("from=2026-12-20&to=2026-12-15&page=-2"), today);
    expect(filters.to).toBe("2026-12-15");
    expect(filters.from).toBe("2026-12-09");
    expect(filters.page).toBe(1);
    expect(readProofFilters(new URLSearchParams("to=yesterday&page=abc"), today)).toMatchObject({ to: today, page: 1 });
  });
});

describe("writeProofFilters", () => {
  it("leaves defaults out of the URL", () => {
    expect(writeProofFilters(readProofFilters(new URLSearchParams(), today), today).toString()).toBe("");
  });

  it("round-trips non-default filters", () => {
    const params = new URLSearchParams("tab=overdue&roomId=r1&userId=u1&from=2026-12-01&to=2026-12-10&page=3");
    const written = writeProofFilters(readProofFilters(params, today), today);
    expect(readProofFilters(written, today)).toEqual(readProofFilters(params, today));
  });
});
