import Ionicons from "@expo/vector-icons/Ionicons";
import Constants from "expo-constants";
import type { ComponentProps, ReactNode } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth, useCurrentUser } from "@/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChipGroup, type ChipOption } from "@/components/ui/chip";
import { ScreenHeader } from "@/components/ui/screen-header";
import { Text } from "@/components/ui/text";
import { useNotifications, type AlertMode } from "@/features/notifications/notifications-provider";
import { formatRelative, initials } from "@/lib/format";
import { useSync } from "@/offline/sync-provider";
import { useTheme, type ThemePreference } from "@/theme/theme-provider";
import { contentWidth, radius, spacing } from "@/theme/tokens";

type IconName = ComponentProps<typeof Ionicons>["name"];

const THEME_OPTIONS: ChipOption<ThemePreference>[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export default function ProfileScreen() {
  const { colors, preference, setPreference } = useTheme();
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const { pendingCount, photoPendingCount, isOnline, isSyncing, lastSyncAt, syncNow } = useSync();
  const notifications = useNotifications();

  const confirmSignOut = () => {
    const waiting = pendingCount + photoPendingCount;
    Alert.alert(
      "Sign out?",
      waiting > 0
        ? `${waiting} item${waiting === 1 ? " hasn't" : "s haven't"} synced yet. They stay on this phone and sync the next time you sign in.`
        : "You'll need your email and password to sign back in.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Sign out", style: "destructive", onPress: () => void signOut("user") },
      ],
    );
  };

  const syncStatus = !isOnline
    ? "Offline"
    : isSyncing
      ? "Syncing…"
      : pendingCount > 0
        ? "Waiting to sync"
        : "Up to date";

  return (
    <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader title="Profile" />

        <Card style={styles.userCard}>
          <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
            <Text variant="title" tone="primary">
              {initials(user.name)}
            </Text>
          </View>
          <View style={styles.flex}>
            <Text variant="heading" numberOfLines={1}>
              {user.name}
            </Text>
            {user.email === null ? null : (
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {user.email}
              </Text>
            )}
            <View style={[styles.role, { backgroundColor: colors.surfaceMuted }]}>
              <Text variant="label" tone="muted">
                {user.role === "admin" ? "Admin" : "Cleaning staff"}
              </Text>
            </View>
          </View>
        </Card>

        <Section title="Sync">
          <Card style={styles.list}>
            <Row
              icon={isOnline ? "wifi" : "cloud-offline-outline"}
              label="Connection"
              value={isOnline ? "Online" : "Offline"}
            />
            <Row icon="sync-outline" label="Status" value={syncStatus} />
            <Row icon="cloud-upload-outline" label="Scans waiting" value={`${pendingCount}`} />
            {photoPendingCount > 0 ? <Row icon="image-outline" label="Photos waiting" value={`${photoPendingCount}`} /> : null}
            <Row
              icon="checkmark-done-outline"
              label="Last sync"
              value={lastSyncAt === null ? "Not this session" : formatRelative(lastSyncAt)}
            />
          </Card>
          <Button
            label="Sync now"
            icon="refresh"
            variant="secondary"
            size="md"
            onPress={() => void syncNow()}
            loading={isSyncing}
            disabled={!isOnline}
          />
        </Section>

        <Section title="Overdue alerts">
          <Card style={styles.list}>
            <Row
              icon={notifications.mode === "off" ? "notifications-off-outline" : "notifications-outline"}
              label="Alerts"
              value={ALERT_LABELS[notifications.mode]}
            />
          </Card>
          <Text variant="caption" tone="muted">
            {ALERT_HINTS[notifications.mode]}
          </Text>
          {notifications.mode === "off" ? (
            <Button
              label="Turn on alerts"
              icon="notifications-outline"
              variant="secondary"
              size="md"
              onPress={() => void notifications.enable()}
            />
          ) : null}
        </Section>

        <Section title="Appearance">
          <ChipGroup options={THEME_OPTIONS} value={preference} onChange={setPreference} accessibilityLabel="Theme" />
        </Section>

        <Button label="Sign out" icon="log-out-outline" variant="danger" onPress={confirmSignOut} />

        <Text variant="caption" tone="muted" align="center">
          Cleaning Plan, version {Constants.expoConfig?.version ?? "1.0.0"}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const ALERT_LABELS: Record<AlertMode, string> = {
  checking: "Checking…",
  push: "On",
  local: "On, from this phone",
  off: "Off",
};

const ALERT_HINTS: Record<AlertMode, string> = {
  checking: "Setting up notifications for rooms that become overdue.",
  push: "You get a notification when one of your rooms becomes overdue, even with the app closed.",
  local:
    "This phone reminds you when one of your rooms becomes overdue. Open the app once a day so it knows your latest schedule.",
  off: "Turn on notifications to hear when one of your rooms becomes overdue.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="label" tone="muted">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Row({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Ionicons name={icon} size={18} color={colors.textMuted} />
      <Text style={styles.flex}>{label}</Text>
      <Text tone="muted">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: { ...contentWidth, padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  userCard: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  avatar: { width: 64, height: 64, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  role: {
    alignSelf: "flex-start",
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.sm,
  },
  section: { gap: spacing.md },
  list: { paddingVertical: 0 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 50,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
