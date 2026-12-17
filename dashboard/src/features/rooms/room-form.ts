import { z } from "zod";

/** Mirrors the API's room rules (backend/src/modules/rooms/schemas.ts). */
export const roomFormSchema = z.object({
  name: z.string().trim().min(1, { error: "Room name is required" }).max(100, { error: "Use at most 100 characters" }),
  floor: z.coerce
    .number({ error: "Enter a floor number" })
    .int({ error: "Use a whole number" })
    .min(-5, { error: "Floor must be -5 or higher" })
    .max(200, { error: "Floor must be 200 or lower" }),
});
export type RoomFormValues = z.infer<typeof roomFormSchema>;
