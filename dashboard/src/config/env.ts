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

export const env = {
  apiUrl: required("VITE_API_URL", import.meta.env.VITE_API_URL),
  /** Must match the API's APP_TIMEZONE: schedules, dates and filters are in this zone. */
  timeZone: import.meta.env.VITE_APP_TIMEZONE?.trim() || "Africa/Cairo",
} as const;
