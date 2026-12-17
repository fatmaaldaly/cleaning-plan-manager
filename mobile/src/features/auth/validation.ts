import { z } from "zod";

/** Client-side checks that mirror backend/src/modules/auth/schemas.ts, for instant feedback. */
export const emailSchema = z.string().trim().max(254).pipe(z.email({ error: "Enter a valid email address" }));
export const passwordSchema = z
  .string()
  .min(8, { error: "Password must be at least 8 characters" })
  .max(72, { error: "Password must be at most 72 characters" });
export const loginPasswordSchema = z.string().min(1, { error: "Password is required" });
export const nameSchema = z.string().trim().min(1, { error: "Name is required" }).max(100);

/** The first problem with a value, or null. */
export function fieldError(schema: z.ZodType, value: string): string | null {
  const result = schema.safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? "Invalid value");
}
