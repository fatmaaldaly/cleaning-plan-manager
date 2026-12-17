import { describe, expect, it } from "vitest";
import { buildRoomQr, roomQrDataUrl } from "./qr";

describe("room QR codes", () => {
  it("uses the format the mobile app scans", () => {
    expect(buildRoomQr("room-1", "tok_abc")).toBe("cleaningplan://room/room-1?t=tok_abc");
  });

  it("renders a PNG data URL", async () => {
    expect(await roomQrDataUrl("room-1", "tok_abc", 128)).toMatch(/^data:image\/png;base64,/);
  });
});
