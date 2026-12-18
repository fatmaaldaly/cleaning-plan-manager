/**
 * Public build-time configuration. VITE_* values are inlined into the browser bundle,
 * so nothing secret may ever go here.
 */
function required(name: string, value: string | undefined): string {
  if (value === undefined || value.trim() === "") {
    throw new Error(`${name} is not set. Copy dashboard/.env.example to dashboard/.env and fill it in.`);
  }
  return value.trim().replace(/\/+$/, "");
}

function optional(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed.replace(/\/+$/, "");
}

const supabaseUrl = optional(import.meta.env.VITE_SUPABASE_URL);
const supabaseAnonKey = optional(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const env = {
  apiUrl: required("VITE_API_URL", import.meta.env.VITE_API_URL),
  /** Must match the API's APP_TIMEZONE: schedules, dates and filters are in this zone. */
  timeZone: import.meta.env.VITE_APP_TIMEZONE?.trim() || "Africa/Cairo",
  /** For the Realtime live scan feed only; the dashboard works without it (no live updates). */
  supabase: supabaseUrl === null || supabaseAnonKey === null ? null : { url: supabaseUrl, anonKey: supabaseAnonKey },
} as const;
