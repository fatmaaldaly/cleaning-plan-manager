import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/theme-provider";
import { radius, spacing, type StatusTone } from "@/theme/tokens";
import { Text } from "./text";

type IconName = ComponentProps<typeof Ionicons>["name"];

const META: Record<StatusTone, { label: string; icon: IconName }> = {
  done: { label: "Done", icon: "checkmark-circle" },
  due: { label: "Due now", icon: "time" },
  overdue: { label: "Overdue", icon: "alert-circle" },
  missed: { label: "Missed", icon: "close-circle" },
  upcoming: { label: "Upcoming", icon: "calendar-outline" },
  pending: { label: "Pending sync", icon: "cloud-upload-outline" },
};

export function StatusBadge({ status, label }: { status: StatusTone; label?: string }) {
  const { colors } = useTheme();
  const tone = colors.status[status];
  const meta = META[status];

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: tone.bg },
        // Pending sync is the one state that isn't settled yet: a dashed outline says "in transit".
        status === "pending" ? [styles.pending, { borderColor: tone.fg }] : null,
      ]}
      accessibilityLabel={`Status: ${label ?? meta.label}`}
    >
      <Ionicons name={meta.icon} size={14} color={tone.fg} />
      <Text variant="label" style={{ color: tone.fg }}>
        {label ?? meta.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: "transparent",
    alignSelf: "flex-start",
  },
  pending: { borderStyle: "dashed" },
});
