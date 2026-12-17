import { AppError } from "../../lib/errors.js";
import { toHourMinute } from "../../lib/time.js";
import type { Database } from "../../types/database.js";
import type { AdminRoomDto, ScheduleDto } from "./schemas.js";

type RoomRow = Database["public"]["Tables"]["rooms"]["Row"];
type ScheduleRow = Database["public"]["Tables"]["cleaning_schedules"]["Row"];

export type ScheduleWithAssignee = Omit<ScheduleRow, "assigned_to"> & {
  assignee: { id: string; name: string } | null;
};

export type RoomWithSchedules = RoomRow & { cleaning_schedules: ScheduleWithAssignee[] };

/** PostgREST select strings shared by the room and schedule queries. */
export const SCHEDULE_COLUMNS =
  "id, room_id, frequency, weekday, window_start, window_end, is_active, created_at, updated_at, assignee:profiles(id, name)";
export const ROOM_WITH_SCHEDULES_COLUMNS = `id, name, floor, qr_token, is_active, created_at, updated_at, cleaning_schedules(${SCHEDULE_COLUMNS})`;

const iso = (timestamp: string): string => new Date(timestamp).toISOString();

export function toScheduleDto(row: ScheduleWithAssignee): ScheduleDto {
  // assigned_to is NOT NULL with a foreign key, so a missing assignee means the query is wrong.
  if (row.assignee === null) {
    throw new AppError(500, "Could not load schedule", { cause: `schedule ${row.id} returned no assignee` });
  }
  return {
    id: row.id,
    roomId: row.room_id,
    assignee: row.assignee,
    frequency: row.frequency,
    weekday: row.weekday,
    windowStart: toHourMinute(row.window_start),
    windowEnd: toHourMinute(row.window_end),
    isActive: row.is_active,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

export function toAdminRoomDto(row: RoomWithSchedules): AdminRoomDto {
  return {
    id: row.id,
    name: row.name,
    floor: row.floor,
    qrToken: row.qr_token,
    isActive: row.is_active,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    schedules: row.cleaning_schedules
      .map(toScheduleDto)
      .sort((a, b) => a.windowStart.localeCompare(b.windowStart)),
  };
}
