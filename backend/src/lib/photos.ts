import { AppError } from "./errors.js";
import { SCAN_PHOTOS_BUCKET, SIGNED_URL_TTL_SECONDS, type Db } from "./supabase.js";

/**
 * Short-lived signed URLs for proof photos in the private bucket, keyed by storage path.
 * The bucket is never public; a URL stops working after SIGNED_URL_TTL_SECONDS.
 */
export async function signPhotoUrls(service: Db, paths: readonly (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((path): path is string => path !== null))];
  const urls = new Map<string, string>();
  if (unique.length === 0) return urls;

  const { data, error } = await service.storage.from(SCAN_PHOTOS_BUCKET).createSignedUrls(unique, SIGNED_URL_TTL_SECONDS);
  if (error !== null) throw new AppError(502, "Could not load proof photos", { cause: error });

  for (const entry of data) {
    if (entry.path !== null && entry.error === null && entry.signedUrl !== null) {
      urls.set(entry.path, entry.signedUrl);
    }
  }
  return urls;
}
