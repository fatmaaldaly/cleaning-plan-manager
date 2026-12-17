import { describe, expect, it } from "vitest";
import { scheduleFormErrors, scheduleFormSchema } from "./schedule-form";

const valid = { assignedTo: "u1", frequency: "daily", weekday: null, windowStart: "07:00", windowEnd: "09:00" } as const;

describe("scheduleFormSchema", () => {
  it("accepts a valid daily schedule", () => {
    expect(scheduleFormSchema.parse(valid)).toEqual(valid);
  });

  it("drops the weekday unless the schedule is weekly", () => {
    expect(scheduleFormSchema.parse({ ...valid, weekday: 3 }).weekday).toBeNull();
    expect(scheduleFormSchema.parse({ ...valid, frequency: "weekly", weekday: 3 }).weekday).toBe(3);
  });

  it("reports field errors for a weekly schedule without a day and a reversed window", () => {
    const result = scheduleFormSchema.safeParse({ ...valid, frequency: "weekly", windowStart: "10:00", windowEnd: "09:30" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(scheduleFormErrors(result.error)).toEqual({
        weekday: "Choose the day of the week",
        windowEnd: "Must be after the start time",
      });
    }
  });

  it("rejects invalid times and a missing staff member", () => {
    const result = scheduleFormSchema.safeParse({ ...valid, assignedTo: "", windowStart: "24:00" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(scheduleFormErrors(result.error)).toMatchObject({
        assignedTo: "Choose a staff member",
        windowStart: "Use a time like 07:30",
      });
    }
  });
});
