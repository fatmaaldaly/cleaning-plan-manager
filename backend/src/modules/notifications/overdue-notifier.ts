import type { FastifyBaseLogger } from "fastify";
import { fetchExpectedCleanings, type ExpectedCleaning } from "../../lib/cleanings.js";
import { fromDbError } from "../../lib/db-errors.js";
import type { Db } from "../../lib/supabase.js";
import { todayInZone } from "../../lib/time.js";
import { deadTokens, type PushMessage, type PushTicket } from "./expo-push.js";

/**
 * Overdue push notifications: every minute, find today's cleanings whose window just closed
 * without a scan and notify the assigned staff member's phones once.
 */

/** Android notification channel the app creates for these alerts. */
export const OVERDUE_CHANNEL_ID = "overdue";

/**
 * Only windows that closed this recently are announced. When the API starts (or was down),
 * rooms that went overdue hours ago don't all arrive at once.
 */
export const NOTIFY_WITHIN_MS = 30 * 60 * 1000;

export function newlyOverdue(items: readonly ExpectedCleaning[], now: Date): ExpectedCleaning[] {
  return items.filter((item) => {
    const closedFor = now.getTime() - Date.parse(item.windowEndsAt);
    return item.status === "overdue" && closedFor >= 0 && closedFor <= NOTIFY_WITHIN_MS;
  });
}

export function overdueMessages(items: readonly ExpectedCleaning[], tokensByUser: ReadonlyMap<string, readonly string[]>): PushMessage[] {
  return items.flatMap((item) =>
    (tokensByUser.get(item.assignee.id) ?? []).map((token) => ({
      to: token,
      title: `${item.room.name} is overdue`,
      body: `The ${item.window.start}–${item.window.end} window closed without a scan. Scan the room's QR code when you clean it.`,
      data: { type: "overdue", roomId: item.room.id, scheduleId: item.scheduleId, date: item.date },
      sound: "default" as const,
      channelId: OVERDUE_CHANNEL_ID,
      priority: "high" as const,
    })),
  );
}

export interface OverdueCheckDeps {
  /** Service-role client: the job reads every schedule and writes the dedupe table. */
  db: Db;
  timeZone: string;
  now: Date;
  send: (messages: readonly PushMessage[]) => Promise<PushTicket[]>;
}

export interface OverdueCheckResult {
  overdue: number;
  messages: number;
  removedTokens: number;
}

export async function runOverdueCheck({ db, timeZone, now, send }: OverdueCheckDeps): Promise<OverdueCheckResult> {
  const today = todayInZone(timeZone, now);
  const items = newlyOverdue(
    await fetchExpectedCleanings(db, { from: today, to: today, timeZone, statuses: ["overdue"] }),
    now,
  );
  if (items.length === 0) return { overdue: 0, messages: 0, removedTokens: 0 };

  // Claim each (schedule, day) first: a row that already exists was notified before, or by
  // another API instance at the same moment, and is skipped.
  const claim = await db
    .from("overdue_notifications")
    .upsert(
      items.map((item) => ({ schedule_id: item.scheduleId, slot_date: item.date, user_id: item.assignee.id })),
      { onConflict: "schedule_id,slot_date", ignoreDuplicates: true },
    )
    .select("schedule_id, slot_date");
  if (claim.error !== null) throw fromDbError(claim.error, "Could not record overdue notifications");
  const claimed = new Set(claim.data.map((row) => `${row.schedule_id}:${row.slot_date}`));
  const toNotify = items.filter((item) => claimed.has(`${item.scheduleId}:${item.date}`));
  if (toNotify.length === 0) return { overdue: items.length, messages: 0, removedTokens: 0 };

  const tokens = await db
    .from("push_tokens")
    .select("token, user_id")
    .in("user_id", [...new Set(toNotify.map((item) => item.assignee.id))]);
  if (tokens.error !== null) throw fromDbError(tokens.error, "Could not load push tokens");

  const tokensByUser = new Map<string, string[]>();
  for (const row of tokens.data) tokensByUser.set(row.user_id, [...(tokensByUser.get(row.user_id) ?? []), row.token]);

  const messages = overdueMessages(toNotify, tokensByUser);
  if (messages.length === 0) return { overdue: items.length, messages: 0, removedTokens: 0 };

  const dead = deadTokens(messages, await send(messages));
  if (dead.length > 0) {
    const removed = await db.from("push_tokens").delete().in("token", dead);
    if (removed.error !== null) throw fromDbError(removed.error, "Could not remove expired push tokens");
  }
  return { overdue: items.length, messages: messages.length, removedTokens: dead.length };
}

/** Runs the check on an interval; returns a stop function. One failed run never stops the next. */
export function startOverdueNotifier(
  deps: Omit<OverdueCheckDeps, "now">,
  intervalMs: number,
  log: FastifyBaseLogger,
): () => void {
  let running = false;
  const tick = async () => {
    if (running) return; // a slow run (network) never overlaps the next one
    running = true;
    try {
      const result = await runOverdueCheck({ ...deps, now: new Date() });
      if (result.messages > 0 || result.removedTokens > 0) log.info(result, "Overdue notifications sent");
    } catch (error) {
      log.error({ err: error }, "Overdue notification check failed");
    } finally {
      running = false;
    }
  };
  const timer = setInterval(() => void tick(), intervalMs);
  void tick();
  return () => clearInterval(timer);
}
