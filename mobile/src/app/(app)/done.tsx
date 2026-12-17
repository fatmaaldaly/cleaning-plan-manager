import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import type { ComponentProps } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Text } from "@/components/ui/text";
import { checklistLabel } from "@/features/scan/checklist";
import { formatTime } from "@/lib/format";
import { useSync } from "@/offline/sync-provider";
import type { PendingScan } from "@/offline/types";
import { useTheme } from "@/theme/theme-provider";
import {
  narrowContentWidth,
  radius,
  spacing,
  type StatusTone,
} from "@/theme/tokens";

type IconName = ComponentProps<typeof Ionicons>["name"];

interface Outcome {
  tone: StatusTone;
  icon: IconName;
  title: string;
  message: string;
}

function describe(
  scan: PendingScan | undefined,
  isOnline: boolean,
  isSyncing: boolean,
): Outcome {
  if (scan === undefined) {
    return {
      tone: "done",
      icon: "checkmark-circle",
      title: "Cleaning saved",
      message: "Your scan was saved. You can follow its status under History.",
    };
  }
  if (scan.state === "synced") {
    return {
      tone: "done",
      icon: "checkmark-circle",
      title: "Cleaning recorded",
      message:
        "The server confirmed your scan. It's now part of the room's proof trail.",
    };
  }
  if (scan.state === "rejected") {
    return {
      tone: "overdue",
      icon: "close-circle",
      title: "Scan not accepted",
      message: scan.error ?? "The server rejected this scan.",
    };
  }
  if (!isOnline) {
    return {
      tone: "pending",
      icon: "cloud-offline",
      title: "Saved offline",
      message:
        "No connection right now. The scan is stored on this phone and syncs automatically when you're back online.",
    };
  }
  return {
    tone: "pending",
    icon: "cloud-upload",
    title: isSyncing ? "Syncing…" : "Waiting to sync",
    message: scan.error ?? "Sending your scan to the server.",
  };
}

export default function DoneScreen() {
  const { colors } = useTheme();
  const { scanId } = useLocalSearchParams<{ scanId?: string }>();
  const { scans, isOnline, isSyncing, syncNow, dismiss } = useSync();

  const scan = scans.find((item) => item.id === scanId);
  const outcome = describe(scan, isOnline, isSyncing);
  const tone = colors.status[outcome.tone];
  const working = scan?.state === "pending" && isOnline;

  const photoNote =
    scan === undefined || scan.photoState === "none"
      ? null
      : scan.photoState === "uploaded"
        ? "Proof photo uploaded"
        : scan.photoState === "failed"
          ? `Photo not uploaded: ${scan.error ?? "upload failed"}`
          : "Proof photo uploads after the scan syncs";

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <View style={styles.hero} accessibilityLiveRegion="polite">
          <Animated.View
            entering={ZoomIn.springify().damping(15)}
            style={[styles.iconRing, { backgroundColor: tone.bg }]}
          >
            {working ? (
              <ActivityIndicator size="large" color={tone.fg} />
            ) : (
              // Keyed on the outcome so the icon pops again when "Saved" turns into "Recorded".
              <Animated.View key={outcome.icon} entering={ZoomIn.duration(220)}>
                <Ionicons name={outcome.icon} size={56} color={tone.fg} />
              </Animated.View>
            )}
          </Animated.View>
          <Text variant="display" align="center" accessibilityRole="header">
            {outcome.title}
          </Text>
          <Text tone="muted" align="center" style={styles.message}>
            {outcome.message}
          </Text>
        </View>

        {scan === undefined ? null : (
          <Animated.View entering={FadeInDown.duration(220).delay(120)}>
            <Card style={styles.summary}>
              <View style={styles.summaryTop}>
                <View style={styles.flex}>
                  <Text variant="plate" numberOfLines={1}>
                    {scan.roomName ?? "Room"}
                  </Text>
                  <Text variant="caption" tone="muted">
                    Scanned at {formatTime(scan.scannedAt)}
                  </Text>
                </View>
                <StatusBadge
                  status={
                    scan.state === "synced"
                      ? "done"
                      : scan.state === "rejected"
                        ? "overdue"
                        : "pending"
                  }
                  label={
                    scan.state === "synced"
                      ? "Synced"
                      : scan.state === "rejected"
                        ? "Rejected"
                        : undefined
                  }
                />
              </View>
              {scan.checklist.length > 0 ? (
                <Text variant="caption" tone="muted">
                  {scan.checklist.map(checklistLabel).join(", ")}
                </Text>
              ) : null}
              {photoNote === null ? null : (
                <View style={styles.photoRow}>
                  <Ionicons
                    name={
                      scan.photoState === "failed" ? "image-outline" : "image"
                    }
                    size={14}
                    color={
                      scan.photoState === "failed"
                        ? colors.danger
                        : colors.textMuted
                    }
                  />
                  <Text
                    variant="caption"
                    tone={scan.photoState === "failed" ? "danger" : "muted"}
                    style={styles.flex}
                  >
                    {photoNote}
                  </Text>
                </View>
              )}
            </Card>
          </Animated.View>
        )}
      </View>

      <View style={styles.actions}>
        {scan?.state === "pending" && isOnline && !isSyncing ? (
          <Button
            label="Retry sync"
            icon="refresh"
            variant="secondary"
            onPress={() => void syncNow()}
          />
        ) : null}
        <Button
          label="Scan another room"
          icon="qr-code-outline"
          onPress={() => {
            if (scan?.state === "rejected") void dismiss(scan.id);
            router.dismissTo("/scan");
          }}
        />
        <Button
          label="Back to my rooms"
          variant="ghost"
          onPress={() => {
            if (scan?.state === "rejected") void dismiss(scan.id);
            router.dismissTo("/");
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: {
    ...narrowContentWidth,
    flex: 1,
    justifyContent: "center",
    padding: spacing.xl,
    gap: spacing.xl,
  },
  hero: { alignItems: "center", gap: spacing.md },
  iconRing: {
    width: 112,
    height: 112,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  message: { maxWidth: 320 },
  summary: { gap: spacing.sm },
  summaryTop: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  photoRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  actions: { ...narrowContentWidth, padding: spacing.lg, gap: spacing.sm },
});
