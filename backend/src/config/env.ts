import { z } from "zod";
import { isValidTimeZone } from "../lib/time.js";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().min(1).default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),

  SUPABASE_URL: z.url(),
  // Optional base URL that clients (phones, browsers) use to reach Supabase, when it differs from
  // SUPABASE_URL, e.g. the PC's LAN IP during local development. Only signed photo links use it;
  // the API itself, and the JWT issuer check, keep using SUPABASE_URL.
  SUPABASE_PUBLIC_URL: z.url().optional(),
  SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  // Only for projects still on the legacy shared JWT secret (HS256).
  // Leave empty to verify tokens against the project's public signing keys (JWKS).
  SUPABASE_JWT_SECRET: z.string().min(32).optional(),

  APP_TIMEZONE: z.string().default("Africa/Cairo").refine(isValidTimeZone, "Unknown IANA time zone"),
  // Comma-separated list of browser origins allowed to call the API (the dashboard).
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:5173")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter((origin) => origin.length > 0),
    ),
  // Where the password reset email links to. Optional: Supabase falls back to its Site URL.
  PASSWORD_RESET_REDIRECT_URL: z.url().optional(),

  // Overdue push notifications: how often to look for rooms that just became overdue. 0 turns it off.
  OVERDUE_CHECK_SECONDS: z.coerce.number().int().min(0).max(3600).default(60),
  // Only needed if "enhanced push security" is turned on for the Expo project.
  EXPO_ACCESS_TOKEN: z.string().min(1).optional(),
});

export type Env = z.infer<typeof envSchema>;

/** Parses and validates the environment once at startup; fails fast with a readable message. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // Treat empty strings as "not set" so optional values can be left blank in .env.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
  const result = envSchema.safeParse(cleaned);
  if (!result.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
