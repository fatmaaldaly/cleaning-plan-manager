import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";
import { z } from "zod";
import { api } from "@/api/endpoints";
import { lightColors } from "@/theme/tokens";
import {
  diffAlerts,
  LOCAL_ALERT_PREFIX,
  type LocalAlert,
} from "./local-alerts";

/** Must match OVERDUE_CHANNEL_ID in the API, which sends pushes to this Android channel. */
export const OVERDUE_CHANNEL_ID = "overdue";

export type PermissionState = "granted" | "denied" | "undetermined";

/** Show alerts while the app is open too: an overdue room needs attention either way. */
export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
  });
}

/** Android needs the channel before asking for permission (Android 13+) and before any alert. */
export async function ensureChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(OVERDUE_CHANNEL_ID, {
    name: "Overdue rooms",
    description: "When a room's cleaning window closes without a scan",
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: lightColors.status.overdue.fg,
  });
}

export async function getPermission(ask: boolean): Promise<PermissionState> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return "granted";
  if (!ask || !current.canAskAgain)
    return current.status === "undetermined" ? "undetermined" : "denied";
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted ? "granted" : "denied";
}

const easExtraSchema = z.object({
  eas: z.object({ projectId: z.string().min(1) }),
});

function projectId(): string | null {
  const fromExtra = easExtraSchema.safeParse(Constants.expoConfig?.extra);
  return fromExtra.success
    ? fromExtra.data.eas.projectId
    : (Constants.easConfig?.projectId ?? null);
}

/**
 * This phone's Expo push token, or null when remote push isn't available here: no EAS project
 * configured, or Expo Go on Android (which dropped remote push in SDK 53).
 */
export async function getPushToken(): Promise<string | null> {
  const id = projectId();
  if (id === null) return null;
  if (
    Platform.OS === "android" &&
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient
  )
    return null;
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
  } catch {
    return null;
  }
}

/** The token registered with the API for the signed-in user, so sign-out can remove it. */
let registeredToken: string | null = null;

export async function registerPushToken(token: string): Promise<void> {
  await api.registerPushToken(token, Platform.OS === "ios" ? "ios" : "android");
  registeredToken = token;
}

/**
 * Sign-out cleanup: the next person on this phone must not get the previous user's alerts.
 * Best effort: a phone that's offline keeps the token until the API sees it again.
 */
export async function clearNotificationsForSignOut(): Promise<void> {
  const token = registeredToken;
  registeredToken = null;
  await Promise.allSettled([
    token === null ? Promise.resolve() : api.removePushToken(token),
    cancelLocalAlerts(),
  ]);
}

/** Brings the phone's scheduled alerts in line with the plan; only touches this feature's alerts. */
export async function syncLocalAlerts(
  planned: readonly LocalAlert[],
): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const { cancel, add } = diffAlerts(
    scheduled.map((request) => request.identifier),
    planned,
  );
  await Promise.all(
    cancel.map((id) => Notifications.cancelScheduledNotificationAsync(id)),
  );
  await Promise.all(
    add.map((alert) =>
      Notifications.scheduleNotificationAsync({
        identifier: alert.id,
        content: {
          title: alert.title,
          body: alert.body,
          data: { type: "overdue", roomId: alert.roomId },
          sound: "default",
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: alert.at,
          channelId: OVERDUE_CHANNEL_ID,
        },
      }),
    ),
  );
}

export async function cancelLocalAlerts(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((request) => request.identifier.startsWith(LOCAL_ALERT_PREFIX))
      .map((request) =>
        Notifications.cancelScheduledNotificationAsync(request.identifier),
      ),
  );
}
