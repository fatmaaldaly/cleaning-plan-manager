import type { Env } from "../config/env.js";
import { AppError } from "./errors.js";
import { SCAN_PHOTOS_BUCKET, SIGNED_URL_TTL_SECONDS, type Db } from "./supabase.js";

/** Turns a URL on SUPABASE_URL into one clients can open. */
export type PublicUrl = (url: string) => string;

/**
 * Signed URLs are built from SUPABASE_URL, which is the API's own route to Supabase
 * (e.g. 127.0.0.1 locally). When SUPABASE_PUBLIC_URL is set, links sent to clients use it instead.
 */
export function createPublicUrl(env: Pick<Env, "SUPABASE_URL" | "SUPABASE_PUBLIC_URL">): PublicUrl {
  if (env.SUPABASE_PUBLIC_URL === undefined) return (url) => url;
  const internal = env.SUPABASE_URL.replace(/\/+$/, "");
  const external = env.SUPABASE_PUBLIC_URL.replace(/\/+$/, "");
  return (url) => (url.startsWith(`${internal}/`) ? external + url.slice(internal.length) : url);
}

/**
 * Short-lived signed URLs for proof photos in the private bucket, keyed by storage path.
 * The bucket is never public; a URL stops working after SIGNED_URL_TTL_SECONDS.
 */
export async function signPhotoUrls(
  service: Db,
  publicUrl: PublicUrl,
  paths: readonly (string | null)[],
): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((path): path is string => path !== null))];
  const urls = new Map<string, string>();
  if (unique.length === 0) return urls;

  const { data, error } = await service.storage.from(SCAN_PHOTOS_BUCKET).createSignedUrls(unique, SIGNED_URL_TTL_SECONDS);
  if (error !== null) throw new AppError(502, "Could not load proof photos", { cause: error });

  for (const entry of data) {
    if (entry.path !== null && entry.error === null && entry.signedUrl !== null) {
      urls.set(entry.path, publicUrl(entry.signedUrl));
    }
  }
  return urls;
}
