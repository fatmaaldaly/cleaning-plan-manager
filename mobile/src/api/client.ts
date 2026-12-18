// expo/fetch (not the global fetch) is what accepts expo-file-system Files inside FormData.
import { fetch, type FetchRequestInit } from "expo/fetch";
import { z } from "zod";
import { env } from "@/config/env";
import { ApiError, NetworkError } from "./errors";

const errorBodySchema = z.object({ statusCode: z.number(), error: z.string(), message: z.string() });

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Auth state the client needs, kept outside React so the sync engine can use it too.
 * The AuthProvider sets it on sign-in and clears it on sign-out.
 */
let accessToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setApiAuth(token: string | null, unauthorizedHandler: (() => void) | null): void {
  accessToken = token;
  onUnauthorized = unauthorizedHandler;
}

export interface RequestOptions<T> {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  /** JSON body, or FormData for uploads. */
  body?: unknown;
  schema: z.ZodType<T>;
  /** Send the bearer token (default true). */
  auth?: boolean;
  timeoutMs?: number;
}

async function send(path: string, init: FetchRequestInit, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${env.apiUrl}${path}`, { ...init, signal: controller.signal });
  } catch {
    // fetch only rejects when there is no HTTP response at all.
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }
}

async function toApiError(response: Awaited<ReturnType<typeof send>>): Promise<ApiError> {
  const parsed = errorBodySchema.safeParse(await response.json().catch(() => null));
  return parsed.success
    ? new ApiError(parsed.data.statusCode, parsed.data.error, parsed.data.message)
    : new ApiError(response.status, response.statusText || "Error", "The server returned an unexpected error.");
}

export async function apiRequest<T>(path: string, options: RequestOptions<T>): Promise<T> {
  const { method = "GET", body, schema, auth = true, timeoutMs = DEFAULT_TIMEOUT_MS } = options;

  const headers: Record<string, string> = { accept: "application/json" };
  if (auth && accessToken !== null) headers.authorization = `Bearer ${accessToken}`;

  let requestBody: FetchRequestInit["body"];
  if (body instanceof FormData) {
    requestBody = body; // fetch sets the multipart boundary itself
  } else if (body !== undefined) {
    headers["content-type"] = "application/json";
    requestBody = JSON.stringify(body);
  }

  const response = await send(path, { method, headers, ...(requestBody === undefined ? {} : { body: requestBody }) }, timeoutMs);

  if (!response.ok) {
    const error = await toApiError(response);
    if (response.status === 401 && auth) onUnauthorized?.();
    throw error;
  }

  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) {
    throw new ApiError(502, "Bad Gateway", "The server sent a response this app doesn't understand. Update the app?");
  }
  return parsed.data;
}
