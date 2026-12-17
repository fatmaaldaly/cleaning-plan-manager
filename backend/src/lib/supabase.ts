import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Env } from "../config/env.js";
import type { Database } from "../types/database.js";

export type Db = SupabaseClient<Database>;

const serverAuthOptions = {
  autoRefreshToken: false,
  persistSession: false,
  detectSessionInUrl: false,
} as const;

/**
 * Bypasses RLS. Used only for what RLS deliberately forbids to users, and always
 * after Fastify has checked the caller's role: reading QR tokens, admin writes,
 * Storage uploads and signed URLs.
 */
export function createServiceClient(env: Env): Db {
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: serverAuthOptions,
  });
}

/**
 * Anonymous client for the public auth endpoints (sign-up, sign-in, password reset).
 * Create one per call: sign-in stores the session on the client instance, so a
 * shared instance could leak one user's session into another request.
 */
export function createAnonClient(env: Env): Db {
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: serverAuthOptions,
  });
}

/**
 * Acts as the signed-in user: every query runs under their JWT, so Postgres RLS
 * applies on top of the API's own role checks.
 */
export function createUserClient(env: Env, accessToken: string): Db {
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    accessToken: () => Promise.resolve(accessToken),
  });
}

export const SCAN_PHOTOS_BUCKET = "scan-photos";
export const SIGNED_URL_TTL_SECONDS = 60 * 60;
