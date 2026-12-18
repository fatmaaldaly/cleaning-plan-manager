import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../src/app.js";
import { loadEnv } from "../../src/config/env.js";

// No Supabase needed: these requests are rejected before any database call.
const env = loadEnv({
  NODE_ENV: "test",
  SUPABASE_URL: "http://127.0.0.1:9",
  SUPABASE_ANON_KEY: "test-anon-key-0000000000",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-key-000000",
});

let app: FastifyInstance;
beforeAll(async () => {
  app = await buildApp(env);
});
afterAll(async () => {
  await app.close();
});

const errorShape = { statusCode: expect.any(Number), error: expect.any(String), message: expect.any(String) };

describe("API surface (no database)", () => {
  it("answers the health check", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });

  it("returns the standard error format for unknown routes", async () => {
    const response = await app.inject({ method: "GET", url: "/nope?x=1" });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ statusCode: 404, error: "Not Found", message: "Route GET /nope not found" });
  });

  it("requires sign-in to register a phone for notifications", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/me/push-token",
      payload: { token: "ExponentPushToken[abc]", platform: "android" },
    });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual(errorShape);
  });

  it("returns 400 with field details when the body fails Zod validation", async () => {
    const response = await app.inject({ method: "POST", url: "/auth/login", payload: { email: "not-an-email" } });
    expect(response.statusCode).toBe(400);
    const body = response.json<{ message: string }>();
    expect(body).toMatchObject({ statusCode: 400, error: "Bad Request" });
    expect(body.message).toContain("body/email");
    expect(body.message).toContain("body/password");
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/auth/login",
      headers: { "content-type": "application/json" },
      payload: "{not json",
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject(errorShape);
  });

  it.each([
    ["GET", "/auth/me"],
    ["GET", "/rooms/my"],
    ["GET", "/rooms"],
    ["POST", "/scans"],
    ["POST", "/scans/sync"],
    ["GET", "/scans/my"],
    ["GET", "/scans"],
    ["GET", "/reports/today"],
    ["GET", "/reports/overdue"],
    ["GET", "/reports/proof"],
    ["GET", "/audit/verify"],
    ["GET", "/staff"],
    ["PATCH", "/schedules/00000000-0000-4000-8000-000000000000"],
  ] as const)("requires a token for %s %s", async (method, url) => {
    const response = await app.inject({ method, url });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ statusCode: 401, error: "Unauthorized", message: "Missing bearer token" });
  });

  it("rejects a malformed token", async () => {
    const response = await app.inject({ method: "GET", url: "/auth/me", headers: { authorization: "Bearer abc.def" } });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ message: "Invalid token" });
  });

  it("sets security headers", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });
});

describe("loadEnv", () => {
  it("fails fast with a readable message", () => {
    expect(() => loadEnv({ SUPABASE_URL: "not a url" })).toThrow(/SUPABASE_URL/);
  });

  it("rejects unknown time zones", () => {
    expect(() =>
      loadEnv({
        SUPABASE_URL: "http://localhost",
        SUPABASE_ANON_KEY: "x".repeat(20),
        SUPABASE_SERVICE_ROLE_KEY: "x".repeat(20),
        APP_TIMEZONE: "Mars/Olympus",
      }),
    ).toThrow(/APP_TIMEZONE/);
  });
});
