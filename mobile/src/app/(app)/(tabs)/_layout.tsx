import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router/js-tabs";
import type { ComponentProps } from "react";
import type { ColorValue } from "react-native";
import { useSync } from "@/offline/sync-provider";
import { useTheme } from "@/theme/theme-provider";
import { fonts } from "@/theme/tokens";

type IconName = ComponentProps<typeof Ionicons>["name"];

function tabIcon(active: IconName, inactive: IconName) {
  function TabIcon({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) {
    // The tab bar always passes a plain color string.
    return <Ionicons name={focused ? active : inactive} size={size} color={typeof color === "string" ? color : undefined} />;
  }
  return TabIcon;
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const { pendingCount } = useSync();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontFamily: fonts.bodyBold, fontSize: 12 },
        tabBarBadgeStyle: { backgroundColor: colors.status.pending.fg, color: colors.surface, fontSize: 10 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Rooms", tabBarIcon: tabIcon("grid", "grid-outline") }} />
      <Tabs.Screen name="scan" options={{ title: "Scan", tabBarIcon: tabIcon("qr-code", "qr-code-outline") }} />
      <Tabs.Screen
        name="history"
        options={{
          title: "History",
          tabBarIcon: tabIcon("time", "time-outline"),
          // Scans waiting to sync, visible from every tab.
          ...(pendingCount > 0 ? { tabBarBadge: pendingCount } : {}),
        }}
      />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: tabIcon("person", "person-outline") }} />
    </Tabs>
  );
}
