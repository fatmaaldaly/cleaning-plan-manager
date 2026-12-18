/**
 * End-to-end tests against a real Supabase (the local CLI stack), seeded with `npm run seed`.
 * Run with: npm run test:integration   (needs the variables from .env.example, incl. SEED_*_PASSWORD)
 *
 * These tests write data (scans, rooms) that cannot be deleted, because scans and the audit
 * log are append-only. Point them at a local or throwaway database only.
 */
import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../src/app.js";
import { loadEnv } from "../../src/config/env.js";
import { createServiceClient } from "../../src/lib/supabase.js";
import { runOverdueCheck } from "../../src/modules/notifications/overdue-notifier.js";

const STAFF_EMAIL = "staff@example.com";
const ADMIN_EMAIL = "admin@example.com";
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);

let app: FastifyInstance;
let staffToken: string;
let adminToken: string;
let staffId: string;
let qrToken: string;
let roomId: string;

const auth = (token: string) => ({ authorization: `Bearer ${token}` });

/** A multipart photo upload request for app.inject, signed in as `token`. */
function photoUpload(token: string, scanId: string, data: Buffer, contentType: string) {
  const boundary = `----test${randomUUID()}`;
  const head = `--${boundary}\r\nContent-Disposition: form-data; name="photo"; filename="photo"\r\nContent-Type: ${contentType}\r\n\r\n`;
  return {
    method: "POST" as const,
    url: `/scans/${scanId}/photo`,
    headers: { ...auth(token), "content-type": `multipart/form-data; boundary=${boundary}` },
    payload: Buffer.concat([Buffer.from(head), data, Buffer.from(`\r\n--${boundary}--\r\n`)]),
  };
}

async function login(email: string, password: string): Promise<{ token: string; id: string }> {
  const response = await app.inject({ method: "POST", url: "/auth/login", payload: { email, password } });
  expect(response.statusCode).toBe(200);
  const body = response.json<{ session: { accessToken: string }; user: { id: string } }>();
  return { token: body.session.accessToken, id: body.user.id };
}

const newScan = (overrides: Record<string, unknown> = {}) => ({
  scanId: randomUUID(),
  qrToken,
  scannedAt: new Date().toISOString(),
  checklist: ["floors_mopped"],
  ...overrides,
});

beforeAll(async () => {
  app = await buildApp(loadEnv());
  const staffPassword = process.env.SEED_STAFF_PASSWORD ?? "";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "";

  const staff = await login(STAFF_EMAIL, staffPassword);
  staffToken = staff.token;
  staffId = staff.id;
  adminToken = (await login(ADMIN_EMAIL, adminPassword)).token;

  // The admin view is the only place QR tokens are visible; pick a room assigned to the staff user.
  const rooms = await app.inject({ method: "GET", url: "/rooms", headers: auth(adminToken) });
  const room = rooms
    .json<{ id: string; qrToken: string; isActive: boolean; schedules: { assignee: { id: string }; isActive: boolean }[] }[]>()
    .find((candidate) => candidate.isActive && candidate.schedules.some((s) => s.isActive && s.assignee.id === staffId));
  if (room === undefined) throw new Error("Seed data missing: no active room assigned to the staff user");
  qrToken = room.qrToken;
  roomId = room.id;
});

afterAll(async () => {
  await app.close();
});

describe("auth", () => {
  it("rejects a wrong password with the standard error shape", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: STAFF_EMAIL, password: "wrong-password" },
    });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ statusCode: 401, error: "Unauthorized", message: "Invalid email or password" });
  });

  it("returns the signed-in profile with its role", async () => {
    const response = await app.inject({ method: "GET", url: "/auth/me", headers: auth(staffToken) });
    expect(response.json()).toMatchObject({ id: staffId, email: STAFF_EMAIL, role: "staff" });
  });

  it("registers new users as staff", async () => {
    const email = `new-${randomUUID().slice(0, 8)}@example.com`;
    const response = await app.inject({
      method: "POST",
      url: "/auth/register",
      payload: { name: "New Person", email, password: "a-strong-password-1" },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ user: { email, name: "New Person", role: "staff" } });
  });

  it("accepts forgot-password without revealing whether the account exists", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/auth/forgot-password",
      payload: { email: `nobody-${randomUUID().slice(0, 8)}@example.com` },
    });
    expect(response.statusCode).toBe(202);
  });
});

describe("role checks", () => {
  it.each([
    ["GET", "/rooms"],
    ["GET", "/scans"],
    ["GET", "/staff"],
    ["GET", "/reports/today"],
    ["GET", "/audit/verify"],
  ] as const)("staff get 403 on admin route %s %s", async (method, url) => {
    const response = await app.inject({ method, url, headers: auth(staffToken) });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ statusCode: 403, error: "Forbidden", message: "Admins only" });
  });
});

describe("rooms", () => {
  it("lists today's assigned rooms with a status for each window", async () => {
    const response = await app.inject({ method: "GET", url: "/rooms/my", headers: auth(staffToken) });
    expect(response.statusCode).toBe(200);
    const body = response.json<{ summary: { total: number }; items: { status: string; room: { id: string } }[] }>();
    expect(body.summary.total).toBe(body.items.length);
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items.some((item) => item.room.id === roomId)).toBe(true);
  });

  it("lets an admin create a room, regenerate its QR and manage schedules", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/rooms",
      headers: auth(adminToken),
      payload: { name: `Test Room ${randomUUID().slice(0, 6)}`, floor: 3 },
    });
    expect(created.statusCode).toBe(201);
    const room = created.json<{ id: string; name: string; qrToken: string }>();
    expect(room.qrToken).toMatch(/^[A-Za-z0-9_-]{32}$/);

    const duplicate = await app.inject({
      method: "POST",
      url: "/rooms",
      headers: auth(adminToken),
      payload: { name: room.name, floor: 3 },
    });
    expect(duplicate.statusCode).toBe(409);

    const regenerated = await app.inject({
      method: "PATCH",
      url: `/rooms/${room.id}`,
      headers: auth(adminToken),
      payload: { regenerateQrToken: true },
    });
    expect(regenerated.json<{ qrToken: string }>().qrToken).not.toBe(room.qrToken);

    const invalid = await app.inject({
      method: "POST",
      url: `/rooms/${room.id}/schedules`,
      headers: auth(adminToken),
      payload: { assignedTo: staffId, frequency: "weekly", windowStart: "09:00", windowEnd: "10:00" },
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json<{ message: string }>().message).toContain("weekday");

    const schedule = await app.inject({
      method: "POST",
      url: `/rooms/${room.id}/schedules`,
      headers: auth(adminToken),
      payload: { assignedTo: staffId, frequency: "weekly", weekday: 3, windowStart: "09:00", windowEnd: "10:00" },
    });
    expect(schedule.statusCode).toBe(201);
    const scheduleId = schedule.json<{ id: string }>().id;

    const switched = await app.inject({
      method: "PATCH",
      url: `/schedules/${scheduleId}`,
      headers: auth(adminToken),
      payload: { frequency: "daily", isActive: false },
    });
    expect(switched.json()).toMatchObject({ frequency: "daily", weekday: null, isActive: false });
  });
});

describe("scans", () => {
  it("records a scan once, even when the request is retried", async () => {
    const scan = newScan();
    const first = await app.inject({ method: "POST", url: "/scans", headers: auth(staffToken), payload: scan });
    expect(first.statusCode).toBe(201);
    expect(first.json()).toMatchObject({ created: true, scan: { id: scan.scanId, roomId, hasPhoto: false } });

    const retry = await app.inject({ method: "POST", url: "/scans", headers: auth(staffToken), payload: scan });
    expect(retry.statusCode).toBe(200);
    expect(retry.json()).toMatchObject({ created: false, scan: { id: scan.scanId } });
  });

  it("rejects an unknown QR code", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/scans",
      headers: auth(staffToken),
      payload: newScan({ qrToken: "this-is-not-a-real-room-token-x" }),
    });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ message: "This QR code does not belong to an active room" });
  });

  it("rejects an invalid checklist before it reaches the database", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/scans",
      headers: auth(staffToken),
      payload: newScan({ checklist: ["drop_tables"] }),
    });
    expect(response.statusCode).toBe(400);
  });

  it("syncs an offline queue: new, duplicate and invalid scans each get a result", async () => {
    const already = newScan({ scannedAt: new Date(Date.now() - 60 * 60_000).toISOString() });
    await app.inject({ method: "POST", url: "/scans", headers: auth(staffToken), payload: already });

    const fresh = newScan({ scannedAt: new Date(Date.now() - 30 * 60_000).toISOString() });
    const invalid = newScan({ qrToken: "unknown-room-token" });

    const response = await app.inject({
      method: "POST",
      url: "/scans/sync",
      headers: auth(staffToken),
      payload: { scans: [fresh, invalid, already] },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json<{ summary: unknown; results: { scanId: string; status: string }[] }>();
    expect(body.summary).toEqual({ created: 1, duplicate: 1, rejected: 1 });
    const statusOf = (id: string) => body.results.find((result) => result.scanId === id)?.status;
    expect(statusOf(fresh.scanId)).toBe("created");
    expect(statusOf(already.scanId)).toBe("duplicate");
    expect(statusOf(invalid.scanId)).toBe("rejected");

    // Syncing the same queue again changes nothing.
    const again = await app.inject({
      method: "POST",
      url: "/scans/sync",
      headers: auth(staffToken),
      payload: { scans: [fresh, already] },
    });
    expect(again.json<{ summary: unknown }>().summary).toEqual({ created: 0, duplicate: 2, rejected: 0 });
  });

  it("stores a proof photo once and serves it through a signed URL", async () => {
    const scan = newScan();
    await app.inject({ method: "POST", url: "/scans", headers: auth(staffToken), payload: scan });

    const notAnImage = await app.inject(photoUpload(staffToken, scan.scanId, Buffer.from("<svg/>"), "image/jpeg"));
    expect(notAnImage.statusCode).toBe(415);

    const upload = await app.inject(photoUpload(staffToken, scan.scanId, JPEG, "image/jpeg"));
    expect(upload.statusCode).toBe(200);
    const body = upload.json<{ scan: { hasPhoto: boolean }; photoUrl: string }>();
    expect(body.scan.hasPhoto).toBe(true);
    expect(body.photoUrl).toContain("token=");

    const retry = await app.inject(photoUpload(staffToken, scan.scanId, JPEG, "image/jpeg"));
    expect(retry.statusCode).toBe(200);

    const replace = await app.inject(photoUpload(staffToken, scan.scanId, PNG, "image/png"));
    expect(replace.statusCode).toBe(409);
  });

  it("does not let another user attach a photo to someone else's scan", async () => {
    const scan = newScan();
    await app.inject({ method: "POST", url: "/scans", headers: auth(staffToken), payload: scan });
    const response = await app.inject(photoUpload(adminToken, scan.scanId, JPEG, "image/jpeg"));
    expect(response.statusCode).toBe(404);
  });

  it("pages through the staff member's history, newest first", async () => {
    const response = await app.inject({ method: "GET", url: "/scans/my?pageSize=5", headers: auth(staffToken) });
    expect(response.statusCode).toBe(200);
    const body = response.json<{ items: { scannedAt: string; room: unknown }[]; pageSize: number; total: number }>();
    expect(body.items).toHaveLength(5);
    expect(body.total).toBeGreaterThan(5);
    const times = body.items.map((item) => item.scannedAt);
    expect([...times].sort().reverse()).toEqual(times);
    expect(body.items.every((item) => item.room !== null)).toBe(true);
  });

  it("gives admins the proof trail with filters and audit hashes", async () => {
    const response = await app.inject({
      method: "GET",
      url: `/scans?roomId=${roomId}&userId=${staffId}&pageSize=10`,
      headers: auth(adminToken),
    });
    expect(response.statusCode).toBe(200);
    const items = response.json<{ items: { room: { id: string }; user: { id: string }; auditHash: string }[] }>().items;
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.room.id).toBe(roomId);
      expect(item.user.id).toBe(staffId);
      expect(item.auditHash).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});

describe("reports and audit", () => {
  it("summarises today for the dashboard", async () => {
    const response = await app.inject({ method: "GET", url: "/reports/today", headers: auth(adminToken) });
    expect(response.statusCode).toBe(200);
    const body = response.json<{ cleanings: { expected: number }; staffOnDuty: unknown[] }>();
    expect(body.cleanings.expected).toBeGreaterThan(0);
    expect(body.staffOnDuty.length).toBeGreaterThan(0);
  });

  it("reports the seeded missed cleaning", async () => {
    const response = await app.inject({ method: "GET", url: "/reports/overdue", headers: auth(adminToken) });
    expect(response.statusCode).toBe(200);
    const body = response.json<{ schedules: { room: { name: string }; occurrences: { status: string }[] }[] }>();
    const kitchen = body.schedules.find((schedule) => schedule.room.name === "Main Kitchen");
    expect(kitchen?.occurrences.some((occurrence) => occurrence.status === "missed")).toBe(true);
  });

  it("exports proof for a room as CSV and PDF", async () => {
    const csv = await app.inject({
      method: "GET",
      url: `/reports/proof?roomId=${roomId}&format=csv`,
      headers: auth(adminToken),
    });
    expect(csv.statusCode).toBe(200);
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.headers["content-disposition"]).toMatch(/attachment; filename="proof-.+\.csv"/);
    expect(csv.body).toContain("record,date,time,room");
    expect(csv.body).toContain("cleaning,");

    const pdf = await app.inject({
      method: "GET",
      url: `/reports/proof?roomId=${roomId}&format=pdf`,
      headers: auth(adminToken),
    });
    expect(pdf.statusCode).toBe(200);
    expect(pdf.headers["content-type"]).toBe("application/pdf");
    expect(pdf.rawPayload.subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("verifies the audit chain end to end", async () => {
    const response = await app.inject({ method: "GET", url: "/audit/verify", headers: auth(adminToken) });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ valid: true, firstInvalid: null });
  });
});

describe("overdue push notifications", () => {
  const token = `ExponentPushToken[test-${randomUUID()}]`;

  it("registers and removes this phone's push token", async () => {
    const register = await app.inject({
      method: "POST",
      url: "/me/push-token",
      headers: auth(staffToken),
      payload: { token, platform: "android" },
    });
    expect(register.statusCode).toBe(200);
    expect(register.json()).toEqual({ registered: true });

    // Registering again (app restart) is fine.
    const again = await app.inject({
      method: "POST",
      url: "/me/push-token",
      headers: auth(staffToken),
      payload: { token, platform: "android" },
    });
    expect(again.statusCode).toBe(200);

    const remove = await app.inject({ method: "DELETE", url: "/me/push-token", headers: auth(staffToken), payload: { token } });
    expect(remove.statusCode).toBe(200);
    expect(remove.json()).toEqual({ registered: false });
  });

  it("rejects something that isn't an Expo push token", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/me/push-token",
      headers: auth(staffToken),
      payload: { token: "not-a-token", platform: "android" },
    });
    expect(response.statusCode).toBe(400);
  });

  it("notifies each overdue window once, however often the check runs", async () => {
    const env = loadEnv();
    const db = createServiceClient(env);
    const sent: string[] = [];
    const send = (messages: readonly { to: string }[]) => {
      sent.push(...messages.map((message) => message.to));
      return Promise.resolve(messages.map(() => ({ status: "ok" as const, id: randomUUID() })));
    };
    const deps = { db, timeZone: env.APP_TIMEZONE, now: new Date(), send };

    await runOverdueCheck(deps);
    const second = await runOverdueCheck(deps);
    expect(second.messages).toBe(0);
    expect(new Set(sent).size).toBe(sent.length);
  });
});
