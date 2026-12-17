import type { Frequency } from "@/api/schemas";

/**
 * Display formatting. Times are shown in the app's time zone (the one schedules use),
 * not the browser's, so the dashboard and the reports always agree.
 */

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(timeZone: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${timeZone}|${JSON.stringify(options)}`;
  let cached = formatters.get(key);
  if (cached === undefined) {
    cached = new Intl.DateTimeFormat("en-GB", { timeZone, ...options });
    formatters.set(key, cached);
  }
  return cached;
}

export const formatTime = (iso: string, timeZone: string): string =>
  formatter(timeZone, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export const formatDateTime = (iso: string, timeZone: string): string =>
  formatter(timeZone, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** "Thu 17 Dec" for a local calendar date (YYYY-MM-DD). */
export function formatDay(isoDate: string): string {
  return formatter("UTC", { weekday: "short", day: "numeric", month: "short" }).format(new Date(`${isoDate}T12:00:00Z`));
}

/** "Thursday, 17 December 2026" for a local calendar date. */
export function formatLongDay(isoDate: string): string {
  return formatter("UTC", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
    new Date(`${isoDate}T12:00:00Z`),
  );
}

/** Today's calendar date (YYYY-MM-DD) in a time zone. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  const parts = formatter(timeZone, { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Adds days to a calendar date (YYYY-MM-DD). */
export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** "45 s", "12 min", "3 h 5 min", "2 d 4 h". */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${minutes % 60} min`;
  const days = Math.floor(hours / 24);
  return hours % 24 === 0 ? `${days} d` : `${days} d ${hours % 24} h`;
}

/** ISO weekday names: 1 = Monday … 7 = Sunday. */
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export function weekdayName(weekday: number): string {
  return WEEKDAYS[weekday - 1] ?? `Day ${weekday}`;
}

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  daily: "Every day",
  weekdays: "Working days (Sun–Thu)",
  weekly: "Once a week",
};

export function frequencyLabel(frequency: Frequency, weekday: number | null): string {
  if (frequency === "weekly" && weekday !== null) return `Every ${weekdayName(weekday)}`;
  return FREQUENCY_LABELS[frequency];
}

const CHECKLIST_LABELS: Record<string, string> = {
  floors_mopped: "Floors mopped",
  surfaces_wiped: "Surfaces wiped",
  bins_emptied: "Bins emptied",
  supplies_restocked: "Supplies restocked",
  glass_cleaned: "Glass & mirrors cleaned",
};

export function checklistLabel(key: string): string {
  return CHECKLIST_LABELS[key] ?? key.replaceAll("_", " ");
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}

/** First characters of a hash, for display next to a copy button. */
export const shortHash = (hash: string): string => `${hash.slice(0, 10)}…`;
