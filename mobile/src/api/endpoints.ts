import { File } from "expo-file-system";
import { apiRequest } from "./client";
import {
  historyPageSchema,
  loginResponseSchema,
  messageResponseSchema,
  myRoomsResponseSchema,
  photoResponseSchema,
  profileSchema,
  pushTokenResponseSchema,
  recordScanResponseSchema,
  registerResponseSchema,
  syncResponseSchema,
} from "./schemas";

export interface ScanPayload {
  scanId: string;
  qrToken: string;
  scannedAt: string;
  checklist: string[];
}

export const api = {
  login: (email: string, password: string) =>
    apiRequest("/auth/login", { method: "POST", body: { email, password }, schema: loginResponseSchema, auth: false }),

  register: (name: string, email: string, password: string) =>
    apiRequest("/auth/register", {
      method: "POST",
      body: { name, email, password },
      schema: registerResponseSchema,
      auth: false,
    }),

  forgotPassword: (email: string) =>
    apiRequest("/auth/forgot-password", { method: "POST", body: { email }, schema: messageResponseSchema, auth: false }),

  me: () => apiRequest("/auth/me", { schema: profileSchema }),

  myRooms: () => apiRequest("/rooms/my", { schema: myRoomsResponseSchema }),

  recordScan: (scan: ScanPayload) =>
    apiRequest("/scans", { method: "POST", body: scan, schema: recordScanResponseSchema }),

  syncScans: (scans: ScanPayload[]) =>
    apiRequest("/scans/sync", { method: "POST", body: { scans }, schema: syncResponseSchema, timeoutMs: 30_000 }),

  uploadPhoto: (scanId: string, fileUri: string) => {
    const form = new FormData();
    // expo-file-system's File is a Blob, so it can go straight into FormData.
    form.append("photo", new File(fileUri));
    return apiRequest(`/scans/${scanId}/photo`, {
      method: "POST",
      body: form,
      schema: photoResponseSchema,
      timeoutMs: 60_000,
    });
  },

  registerPushToken: (token: string, platform: "ios" | "android") =>
    apiRequest("/me/push-token", { method: "POST", body: { token, platform }, schema: pushTokenResponseSchema }),

  removePushToken: (token: string) =>
    apiRequest("/me/push-token", { method: "DELETE", body: { token }, schema: pushTokenResponseSchema, timeoutMs: 5_000 }),

  scanHistory: (page: number, pageSize = 20) =>
    apiRequest(`/scans/my?page=${page}&pageSize=${pageSize}`, { schema: historyPageSchema }),
};
