import { z } from "zod";
import { profileSchema } from "@/api/schemas";

/**
 * The admin's session lives in sessionStorage: it survives a page reload but not closing the
 * tab or browser, which limits how long a token sits on a shared office computer. It is
 * validated on read, so a tampered or outdated entry is simply ignored.
 */
const KEY = "cpm.session";

const storedSessionSchema = z.object({
  accessToken: z.string().min(1),
  /** Unix seconds. */
  expiresAt: z.number(),
  user: profileSchema,
});
export type StoredSession = z.infer<typeof storedSessionSchema>;

export function isExpired(expiresAt: number, nowMs: number = Date.now()): boolean {
  return expiresAt <= Math.floor(nowMs / 1000);
}

export function loadSession(storage: Storage = sessionStorage): StoredSession | null {
  const raw = storage.getItem(KEY);
  if (raw === null) return null;
  try {
    const parsed = storedSessionSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession, storage: Storage = sessionStorage): void {
  storage.setItem(KEY, JSON.stringify(session));
}

export function clearSession(storage: Storage = sessionStorage): void {
  storage.removeItem(KEY);
}
