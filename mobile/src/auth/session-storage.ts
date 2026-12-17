import * as SecureStore from "expo-secure-store";
import { z } from "zod";
import { profileSchema, type Profile } from "@/api/schemas";

/**
 * The session lives in the device keychain / keystore (expo-secure-store), never in
 * plain storage. The JWT and the profile are stored under separate keys so each value
 * stays well below the ~2 KB size some platforms enforce.
 */
const TOKEN_KEY = "cpm.accessToken";
const META_KEY = "cpm.session";

const metaSchema = z.object({ expiresAt: z.number(), user: profileSchema });

export interface StoredSession {
  accessToken: string;
  /** Unix seconds. */
  expiresAt: number;
  user: Profile;
}

const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export async function saveSession(session: StoredSession): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, session.accessToken, options);
  await SecureStore.setItemAsync(META_KEY, JSON.stringify({ expiresAt: session.expiresAt, user: session.user }), options);
}

/** Returns the stored session, or null if there is none or it is unreadable. */
export async function loadSession(): Promise<StoredSession | null> {
  const [token, rawMeta] = await Promise.all([
    SecureStore.getItemAsync(TOKEN_KEY, options),
    SecureStore.getItemAsync(META_KEY, options),
  ]);
  if (token === null || rawMeta === null) return null;

  try {
    const meta = metaSchema.parse(JSON.parse(rawMeta));
    return { accessToken: token, expiresAt: meta.expiresAt, user: meta.user };
  } catch {
    await clearSession();
    return null;
  }
}

export async function clearSession(): Promise<void> {
  await Promise.all([SecureStore.deleteItemAsync(TOKEN_KEY, options), SecureStore.deleteItemAsync(META_KEY, options)]);
}

/** True when the session expires within `marginSeconds` (default: already expired). */
export function isExpired(expiresAt: number, nowMs: number = Date.now(), marginSeconds = 0): boolean {
  return expiresAt - marginSeconds <= Math.floor(nowMs / 1000);
}
