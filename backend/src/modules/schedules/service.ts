import { fromDbError } from "../../lib/db-errors.js";
import { notFound, unprocessable } from "../../lib/errors.js";
import type { Db } from "../../lib/supabase.js";
import { toHourMinute } from "../../lib/time.js";
import type { Database } from "../../types/database.js";
import { SCHEDULE_COLUMNS, toScheduleDto } from "../rooms/mappers.js";
import type { ScheduleDto } from "../rooms/schemas.js";
import {
  scheduleShapeProblems,
  type CreateScheduleInput,
  type ScheduleShape,
  type UpdateScheduleInput,
} from "./schemas.js";

type ScheduleUpdate = Database["public"]["Tables"]["cleaning_schedules"]["Update"];

// Admin-only operations (routes call them after requireAdmin), on the service-role client.

async function assertAssignableStaff(service: Db, userId: string): Promise<void> {
  const { data, error } = await service.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (error !== null) throw fromDbError(error, "Could not check the staff member");
  if (data === null) throw unprocessable("Staff member not found");
  if (data.role !== "staff") throw unprocessable("Schedules can only be assigned to cleaning staff");
}

function assertValidShape(shape: ScheduleShape): void {
  const problems = scheduleShapeProblems(shape);
  if (problems.length > 0) throw unprocessable(problems.join("; "));
}

export async function createSchedule(service: Db, roomId: string, input: CreateScheduleInput): Promise<ScheduleDto> {
  const room = await service.from("rooms").select("id").eq("id", roomId).maybeSingle();
  if (room.error !== null) throw fromDbError(room.error, "Could not load room");
  if (room.data === null) throw notFound("Room not found");

  await assertAssignableStaff(service, input.assignedTo);

  const { data, error } = await service
    .from("cleaning_schedules")
    .insert({
      room_id: roomId,
      assigned_to: input.assignedTo,
      frequency: input.frequency,
      weekday: input.weekday,
      window_start: input.windowStart,
      window_end: input.windowEnd,
    })
    .select(SCHEDULE_COLUMNS)
    .single();
  if (error !== null) throw fromDbError(error, "Could not create schedule");
  return toScheduleDto(data);
}

export async function updateSchedule(
  service: Db,
  scheduleId: string,
  input: UpdateScheduleInput,
): Promise<ScheduleDto> {
  const current = await service
    .from("cleaning_schedules")
    .select("frequency, weekday, window_start, window_end")
    .eq("id", scheduleId)
    .maybeSingle();
  if (current.error !== null) throw fromDbError(current.error, "Could not load schedule");
  if (current.data === null) throw notFound("Schedule not found");

  // Validate the schedule as it will be after the update, not just the changed fields.
  const frequency = input.frequency ?? current.data.frequency;
  const next: ScheduleShape = {
    frequency,
    // Moving away from weekly drops the weekday automatically.
    weekday: frequency === "weekly" ? (input.weekday ?? current.data.weekday) : null,
    windowStart: input.windowStart ?? toHourMinute(current.data.window_start),
    windowEnd: input.windowEnd ?? toHourMinute(current.data.window_end),
  };
  assertValidShape(next);
  if (input.assignedTo !== undefined) await assertAssignableStaff(service, input.assignedTo);

  const changes: ScheduleUpdate = {
    frequency: next.frequency,
    weekday: next.weekday,
    window_start: next.windowStart,
    window_end: next.windowEnd,
  };
  if (input.assignedTo !== undefined) changes.assigned_to = input.assignedTo;
  if (input.isActive !== undefined) changes.is_active = input.isActive;

  const { data, error } = await service
    .from("cleaning_schedules")
    .update(changes)
    .eq("id", scheduleId)
    .select(SCHEDULE_COLUMNS)
    .single();
  if (error !== null) throw fromDbError(error, "Could not update schedule");
  return toScheduleDto(data);
}
