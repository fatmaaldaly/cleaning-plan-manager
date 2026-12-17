import { describe, expect, it } from "vitest";
import { buildRoomQr, parseRoomQr } from "@/features/scan/qr";

const ROOM_ID = "3f2b8c1e-9a4d-4e7b-8c2a-1b2c3d4e5f60";
const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz012345";

describe("parseRoomQr", () => {
  it("reads the room URL format", () => {
    expect(parseRoomQr(`cleaningplan://room/${ROOM_ID}?t=${TOKEN}`)).toEqual({ roomId: ROOM_ID, qrToken: TOKEN });
  });

  it("round-trips with buildRoomQr", () => {
    expect(parseRoomQr(buildRoomQr(ROOM_ID, TOKEN))).toEqual({ roomId: ROOM_ID, qrToken: TOKEN });
  });

  it("normalises the room id to lower case but keeps the token as is", () => {
    expect(parseRoomQr(`cleaningplan://room/${ROOM_ID.toUpperCase()}?t=${TOKEN}`)).toEqual({
      roomId: ROOM_ID,
      qrToken: TOKEN,
    });
  });

  it("accepts a bare token and trims whitespace", () => {
    expect(parseRoomQr(`  ${TOKEN}\n`)).toEqual({ roomId: null, qrToken: TOKEN });
  });

  it.each([
    "",
    "https://example.com",
    `cleaningplan://room/not-a-uuid?t=${TOKEN}`,
    `cleaningplan://room/${ROOM_ID}?t=short`,
    `cleaningplan://room/${ROOM_ID}?t=${TOKEN}&extra=1`,
    `${TOKEN}x`,
    "WIFI:S:office;T:WPA;P:secret;;",
  ])("rejects %j", (value) => {
    expect(parseRoomQr(value)).toBeNull();
  });
});
