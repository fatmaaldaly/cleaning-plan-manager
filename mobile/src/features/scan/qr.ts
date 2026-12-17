/**
 * Room QR codes encode `cleaningplan://room/<roomId>?t=<qrToken>`.
 * The token is the secret the server checks; the room id only lets the app name the
 * room before it is online. A bare 32-character token is accepted too.
 */
export interface RoomQr {
  qrToken: string;
  roomId: string | null;
}

const TOKEN = "[A-Za-z0-9_-]{32}";
const UUID = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
const URL_PATTERN = new RegExp(`^cleaningplan://room/(${UUID})\\?t=(${TOKEN})$`, "i");
const BARE_PATTERN = new RegExp(`^(${TOKEN})$`);

export function parseRoomQr(data: string): RoomQr | null {
  const value = data.trim();

  const url = URL_PATTERN.exec(value);
  if (url?.[1] !== undefined && url[2] !== undefined) {
    return { roomId: url[1].toLowerCase(), qrToken: url[2] };
  }

  const bare = BARE_PATTERN.exec(value);
  if (bare?.[1] !== undefined) return { roomId: null, qrToken: bare[1] };

  return null;
}

export function buildRoomQr(roomId: string, qrToken: string): string {
  return `cleaningplan://room/${roomId}?t=${qrToken}`;
}
