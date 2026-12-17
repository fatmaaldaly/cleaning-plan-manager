import { z } from "zod";
import { frequencySchema } from "@/api/schemas";

/** Schedule form rules; mirrors the API (backend/src/modules/schedules/schemas.ts). */
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Use a time like 07:30" });

export const scheduleFormSchema = z
  .object({
    assignedTo: z.string().min(1, { error: "Choose a staff member" }),
    frequency: frequencySchema,
    weekday: z.number().int().min(1).max(7).nullable(),
    windowStart: timeSchema,
    windowEnd: timeSchema,
  })
  .superRefine((values, context) => {
    if (values.frequency === "weekly" && values.weekday === null) {
      context.addIssue({ code: "custom", path: ["weekday"], message: "Choose the day of the week" });
    }
    if (values.windowEnd <= values.windowStart) {
      context.addIssue({ code: "custom", path: ["windowEnd"], message: "Must be after the start time" });
    }
  })
  // Only weekly schedules carry a weekday.
  .transform((values) => ({ ...values, weekday: values.frequency === "weekly" ? values.weekday : null }));

export type ScheduleFormValues = z.output<typeof scheduleFormSchema>;
export type ScheduleFormErrors = Partial<Record<"assignedTo" | "frequency" | "weekday" | "windowStart" | "windowEnd", string>>;

export function scheduleFormErrors(error: z.ZodError): ScheduleFormErrors {
  const errors: ScheduleFormErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (
      (key === "assignedTo" || key === "frequency" || key === "weekday" || key === "windowStart" || key === "windowEnd") &&
      errors[key] === undefined
    ) {
      errors[key] = issue.message;
    }
  }
  return errors;
}
