import { z } from "zod";
import { apiDownload, apiRequest, toQuery } from "./client";
import {
  auditVerifySchema,
  loginResponseSchema,
  messageResponseSchema,
  overdueReportSchema,
  personRefSchema,
  roomSchema,
  scanPageSchema,
  scheduleSchema,
  todayReportSchema,
  type Frequency,
} from "./schemas";

export interface RoomInput {
  name: string;
  floor: number;
}

export interface RoomUpdate {
  name?: string;
  floor?: number;
  isActive?: boolean;
  regenerateQrToken?: true;
}

export interface ScheduleInput {
  assignedTo: string;
  frequency: Frequency;
  weekday: number | null;
  windowStart: string;
  windowEnd: string;
}

export type ScheduleUpdate = Partial<ScheduleInput> & { isActive?: boolean };

export interface ScanFilters {
  roomId?: string;
  userId?: string;
  from?: string;
  to?: string;
}

export interface DateRange {
  from?: string;
  to?: string;
}

export const api = {
  login: (email: string, password: string) =>
    apiRequest("/auth/login", loginResponseSchema, { method: "POST", body: { email, password }, auth: false }),

  forgotPassword: (email: string) =>
    apiRequest("/auth/forgot-password", messageResponseSchema, { method: "POST", body: { email }, auth: false }),

  // Rooms and schedules
  rooms: () => apiRequest("/rooms", z.array(roomSchema)),
  room: (id: string) => apiRequest(`/rooms/${id}`, roomSchema),
  createRoom: (input: RoomInput) => apiRequest("/rooms", roomSchema, { method: "POST", body: input }),
  updateRoom: (id: string, update: RoomUpdate) =>
    apiRequest(`/rooms/${id}`, roomSchema, { method: "PATCH", body: update }),
  createSchedule: (roomId: string, input: ScheduleInput) =>
    apiRequest(`/rooms/${roomId}/schedules`, scheduleSchema, { method: "POST", body: input }),
  updateSchedule: (id: string, update: ScheduleUpdate) =>
    apiRequest(`/schedules/${id}`, scheduleSchema, { method: "PATCH", body: update }),
  staff: () => apiRequest("/staff", z.array(personRefSchema)),

  // Reports and proof trail
  today: () => apiRequest("/reports/today", todayReportSchema),
  overdue: (range: DateRange) => apiRequest(`/reports/overdue${toQuery({ ...range })}`, overdueReportSchema),
  scans: (filters: ScanFilters, page: number, pageSize = 25) =>
    apiRequest(`/scans${toQuery({ ...filters, page, pageSize })}`, scanPageSchema),
  exportProof: (roomId: string, range: DateRange, format: "pdf" | "csv") =>
    apiDownload(`/reports/proof${toQuery({ roomId, ...range, format })}`, `proof.${format}`),
  verifyAudit: () => apiRequest("/audit/verify", auditVerifySchema, { timeoutMs: 60_000 }),
};
