import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppState, Linking } from "react-native";
import { displayStatus } from "@/features/rooms/room-status";
import { useMyRooms } from "@/features/rooms/use-my-rooms";
import { useSync } from "@/offline/sync-provider";
import { planLocalAlerts } from "./local-alerts";
import {
  cancelLocalAlerts,
  configureNotificationHandler,
  ensureChannel,
  getPermission,
  getPushToken,
  registerPushToken,
  syncLocalAlerts,
  type PermissionState,
} from "./push";

/**
 * How overdue alerts reach this phone:
 *  push   the API sends them (works with the app closed, follows schedule changes)
 *  local  the phone schedules them from today's room list (Expo Go on Android, no EAS project)
 *  off    notifications aren't allowed
 */
export type AlertMode = "checking" | "push" | "local" | "off";

interface NotificationsContextValue {
  mode: AlertMode;
  permission: PermissionState;
  /** Asks for permission, or opens Settings when the system won't ask again. */
  enable: () => Promise<void>;
}

interface AlertSetup {
  permission: PermissionState;
  mode: AlertMode;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

configureNotificationHandler();

/** Prepares the channel and permission, then registers for push or falls back to local alerts. */
async function setUpAlerts(ask: boolean): Promise<AlertSetup> {
  await ensureChannel();
  const permission = await getPermission(ask);
  if (permission !== "granted") return { permission, mode: "off" };
  const token = await getPushToken();
  if (token === null) return { permission, mode: "local" };
  try {
    await registerPushToken(token);
    return { permission, mode: "push" };
  } catch {
    // Offline or the API is down: alert from the phone until the next check registers the token.
    return { permission, mode: "local" };
  }
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [permission, setPermission] = useState<PermissionState>("undetermined");
  const [mode, setMode] = useState<AlertMode>("checking");
  const rooms = useMyRooms();
  const { scans } = useSync();

  const apply = useCallback((result: AlertSetup) => {
    setPermission(result.permission);
    setMode(result.mode);
  }, []);

  // Ask once after sign-in (staff need these alerts to do their job), then re-check without
  // asking whenever the app comes back to the foreground, e.g. from Settings.
  useEffect(() => {
    let active = true;
    const check = (ask: boolean) =>
      void setUpAlerts(ask)
        .catch((): AlertSetup => ({ permission: "undetermined", mode: "off" }))
        .then((result) => {
          if (active) apply(result);
        });
    check(true);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check(false);
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [apply]);

  // Local mode: keep one scheduled alert per open window that isn't cleaned yet.
  const planned = useMemo(
    () =>
      planLocalAlerts(
        (rooms.data?.items ?? []).map((room) => ({ ...room, displayStatus: displayStatus(room, scans) })),
        new Date(),
      ),
    [rooms.data, scans],
  );
  useEffect(() => {
    if (mode === "local") void syncLocalAlerts(planned).catch(() => undefined);
    else if (mode === "push") void cancelLocalAlerts().catch(() => undefined);
  }, [mode, planned]);

  // Tapping an alert opens today's rooms, where the overdue room is at the top.
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      if (response.notification.request.content.data?.type === "overdue") router.navigate("/");
    });
    return () => subscription.remove();
  }, []);

  const enable = useCallback(async () => {
    const current = await Notifications.getPermissionsAsync();
    if (!current.granted && !current.canAskAgain) {
      await Linking.openSettings();
      return;
    }
    apply(await setUpAlerts(true));
  }, [apply]);

  return <NotificationsContext value={{ mode, permission, enable }}>{children}</NotificationsContext>;
}

export function useNotifications(): NotificationsContextValue {
  const context = use(NotificationsContext);
  if (context === null) throw new Error("useNotifications must be used inside <NotificationsProvider>");
  return context;
}
