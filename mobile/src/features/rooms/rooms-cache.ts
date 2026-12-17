import Storage from "expo-sqlite/kv-store";
import { z } from "zod";
import { myRoomsResponseSchema, roomRefSchema, type MyRoomsResponse, type RoomRef } from "@/api/schemas";

/**
 * Last known room list per user, so the app shows something useful when opened offline,
 * plus a directory of room names used to label scans made without a connection.
 */
const cachedRoomsSchema = z.object({ savedAt: z.number(), data: myRoomsResponseSchema });
const directorySchema = z.record(z.string(), roomRefSchema);

const roomsKey = (userId: string) => `cache.myRooms.${userId}`;
const directoryKey = (userId: string) => `cache.roomDirectory.${userId}`;

function readJson<T>(key: string, schema: z.ZodType<T>): T | null {
  const raw = Storage.getItemSync(key);
  if (raw === null) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function loadCachedRooms(userId: string): { data: MyRoomsResponse; savedAt: number } | null {
  return readJson(roomsKey(userId), cachedRoomsSchema);
}

export function saveRooms(userId: string, data: MyRoomsResponse): void {
  Storage.setItemSync(roomsKey(userId), JSON.stringify({ savedAt: Date.now(), data }));

  const directory = readJson(directoryKey(userId), directorySchema) ?? {};
  for (const item of data.items) directory[item.room.id] = item.room;
  Storage.setItemSync(directoryKey(userId), JSON.stringify(directory));
}

export function lookupRoom(userId: string, roomId: string): RoomRef | null {
  return readJson(directoryKey(userId), directorySchema)?.[roomId] ?? null;
}
