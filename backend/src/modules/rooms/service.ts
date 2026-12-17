import { randomBytes } from "node:crypto";
import { countByStatus, fetchExpectedCleanings } from "../../lib/cleanings.js";
import { fromDbError, isUniqueViolation } from "../../lib/db-errors.js";
import { conflict, notFound } from "../../lib/errors.js";
import type { Db } from "../../lib/supabase.js";
import type { Database } from "../../types/database.js";
import { ROOM_WITH_SCHEDULES_COLUMNS, toAdminRoomDto } from "./mappers.js";
import type { AdminRoomDto, UpdateRoomInput } from "./schemas.js";

type RoomUpdate = Database["public"]["Tables"]["rooms"]["Update"];

/** 24 random bytes → 32 base64url characters (matches public.generate_qr_token()). */
export function generateQrToken(): string {
  return randomBytes(24).toString("base64url");
}

const duplicateRoom = () => conflict("A room with this name already exists on this floor");

/** Today's (or `date`'s) cleanings assigned to the user, with status. */
export async function getMyRooms(db: Db, userId: string, date: string, timeZone: string) {
  const items = await fetchExpectedCleanings(db, { from: date, to: date, timeZone, assignedTo: userId });
  return {
    date,
    timezone: timeZone,
    summary: { total: items.length, ...countByStatus(items) },
    items: items.map((item) => ({
      scheduleId: item.scheduleId,
      room: item.room,
      window: item.window,
      windowStartsAt: item.windowStartsAt,
      windowEndsAt: item.windowEndsAt,
      status: item.status,
      scan: item.scan === null ? null : { id: item.scan.id, scannedAt: item.scan.scannedAt },
    })),
  };
}

// The functions below need qr_token, which RLS hides from every API user, so they use
// the service-role client. Routes only call them after requireAdmin.

export async function listRooms(service: Db, includeInactive: boolean): Promise<AdminRoomDto[]> {
  let query = service
    .from("rooms")
    .select(ROOM_WITH_SCHEDULES_COLUMNS)
    .order("floor")
    .order("name");
  if (!includeInactive) query = query.eq("is_active", true);

  const { data, error } = await query;
  if (error !== null) throw fromDbError(error, "Could not load rooms");
  return data.map(toAdminRoomDto);
}

export async function getRoom(service: Db, roomId: string): Promise<AdminRoomDto> {
  const { data, error } = await service
    .from("rooms")
    .select(ROOM_WITH_SCHEDULES_COLUMNS)
    .eq("id", roomId)
    .maybeSingle();
  if (error !== null) throw fromDbError(error, "Could not load room");
  if (data === null) throw notFound("Room not found");
  return toAdminRoomDto(data);
}

export async function createRoom(service: Db, input: { name: string; floor: number }): Promise<AdminRoomDto> {
  const { data, error } = await service
    .from("rooms")
    .insert({ name: input.name, floor: input.floor, qr_token: generateQrToken() })
    .select(ROOM_WITH_SCHEDULES_COLUMNS)
    .single();
  if (error !== null) throw isUniqueViolation(error) ? duplicateRoom() : fromDbError(error, "Could not create room");
  return toAdminRoomDto(data);
}

export async function updateRoom(service: Db, roomId: string, input: UpdateRoomInput): Promise<AdminRoomDto> {
  const changes: RoomUpdate = {};
  if (input.name !== undefined) changes.name = input.name;
  if (input.floor !== undefined) changes.floor = input.floor;
  if (input.isActive !== undefined) changes.is_active = input.isActive;
  if (input.regenerateQrToken === true) changes.qr_token = generateQrToken();

  const { data, error } = await service
    .from("rooms")
    .update(changes)
    .eq("id", roomId)
    .select(ROOM_WITH_SCHEDULES_COLUMNS)
    .maybeSingle();
  if (error !== null) throw isUniqueViolation(error) ? duplicateRoom() : fromDbError(error, "Could not update room");
  if (data === null) throw notFound("Room not found");
  return toAdminRoomDto(data);
}
