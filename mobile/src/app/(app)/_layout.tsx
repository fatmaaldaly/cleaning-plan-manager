import { Stack } from "expo-router";
import { NotificationsProvider } from "@/features/notifications/notifications-provider";
import { SyncProvider } from "@/offline/sync-provider";
import { useTheme } from "@/theme/theme-provider";

export default function AppLayout() {
  const { colors } = useTheme();
  return (
    <SyncProvider>
      <NotificationsProvider>
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.text,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="confirm" options={{ title: "Confirm cleaning", headerBackTitle: "Scan" }} />
          <Stack.Screen name="done" options={{ headerShown: false, gestureEnabled: false, animation: "fade" }} />
        </Stack>
      </NotificationsProvider>
    </SyncProvider>
  );
}
