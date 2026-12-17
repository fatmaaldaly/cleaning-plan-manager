import { z } from "zod";
import { frequencySchema, timeOfDaySchema, uuidSchema, weekdaySchema } from "../../schemas/common.js";

export interface ScheduleShape {
  frequency: z.infer<typeof frequencySchema>;
  weekday: number | null;
  windowStart: string;
  windowEnd: string;
}

/** Rules a complete schedule must satisfy; returns user-facing problems. Mirrors the DB checks. */
export function scheduleShapeProblems(shape: ScheduleShape): string[] {
  const problems: string[] = [];
  if (shape.frequency === "weekly" && shape.weekday === null) {
    problems.push("Weekly schedules need a weekday (1 = Monday … 7 = Sunday)");
  }
  if (shape.frequency !== "weekly" && shape.weekday !== null) {
    problems.push("Only weekly schedules have a weekday");
  }
  if (shape.windowEnd <= shape.windowStart) {
    problems.push("The window must end after it starts");
  }
  return problems;
}

export const createScheduleBodySchema = z
  .object({
    assignedTo: uuidSchema,
    frequency: frequencySchema,
    weekday: weekdaySchema.nullable().default(null),
    windowStart: timeOfDaySchema,
    windowEnd: timeOfDaySchema,
  })
  .superRefine((body, context) => {
    for (const message of scheduleShapeProblems(body)) context.addIssue({ code: "custom", message });
  });
export type CreateScheduleInput = z.infer<typeof createScheduleBodySchema>;

export const updateScheduleBodySchema = z
  .object({
    assignedTo: uuidSchema.optional(),
    frequency: frequencySchema.optional(),
    weekday: weekdaySchema.nullable().optional(),
    windowStart: timeOfDaySchema.optional(),
    windowEnd: timeOfDaySchema.optional(),
    /** false deactivates the schedule; past cleanings stay in reports. */
    isActive: z.boolean().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Provide at least one field to update");
export type UpdateScheduleInput = z.infer<typeof updateScheduleBodySchema>;
