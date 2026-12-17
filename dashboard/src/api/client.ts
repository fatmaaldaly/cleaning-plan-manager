import { z } from "zod";
import { env } from "@/config/env";
import { ApiError, NetworkError } from "./errors";

/**
 * Thin fetch wrapper: adds the bearer token, applies a timeout, turns error responses into
 * ApiError (the API always answers { statusCode, error, message }) and validates every
 * successful response with Zod, so the UI never renders data of an unexpected shape.
 */

let accessToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

/** Called by the auth provider on sign-in, session restore and sign-out. */
export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/** What to do when the API answers 401 to an authenticated request (sign out). */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

const errorBodySchema = z.object({ statusCode: z.number(), error: z.string(), message: z.string() });

const DEFAULT_TIMEOUT_MS = 20_000;

type Method = "GET" | "POST" | "PATCH";

interface RequestOptions {
  method?: Method;
  body?: unknown;
  /** Send the bearer token. Default true. */
  auth?: boolean;
  timeoutMs?: number;
}

/** Query string from an object, skipping undefined and empty values. */
export function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query === "" ? "" : `?${query}`;
}

async function send(path: string, { method = "GET", body, auth = true, timeoutMs = DEFAULT_TIMEOUT_MS }: RequestOptions) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (auth && accessToken !== null) headers.authorization = `Bearer ${accessToken}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${env.apiUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const parsed = errorBodySchema.safeParse(await response.json().catch(() => null));
    const error = parsed.success
      ? new ApiError(parsed.data.statusCode, parsed.data.error, parsed.data.message)
      : new ApiError(response.status, response.statusText || "Error", `Request failed (${response.status})`);
    if (error.statusCode === 401 && auth) onUnauthorized?.();
    throw error;
  }
  return response;
}

/** JSON request whose response is validated against `schema`. */
export async function apiRequest<T>(path: string, schema: z.ZodType<T>, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options);
  const parsed = schema.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success) {
    throw new ApiError(502, "Bad Gateway", "The server sent an unexpected response.");
  }
  return parsed.data;
}

/** Downloads a file response (e.g. a PDF export) and returns it with its server-given name. */
export async function apiDownload(path: string, fallbackName: string): Promise<{ blob: Blob; fileName: string }> {
  const response = await send(path, { timeoutMs: 60_000 });
  return { blob: await response.blob(), fileName: fileNameFrom(response.headers.get("content-disposition")) ?? fallbackName };
}

/** The filename from a Content-Disposition header, if any. */
export function fileNameFrom(header: string | null): string | null {
  if (header === null) return null;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header)?.[1];
  if (encoded !== undefined) {
    try {
      return decodeURIComponent(encoded);
    } catch {
      // fall through to the plain filename
    }
  }
  return /filename="?([^";]+)"?/i.exec(header)?.[1] ?? null;
}
