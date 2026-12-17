import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/theme-provider";
import { radius, spacing, type StatusTone } from "@/theme/tokens";
import { Text } from "./text";

type IconName = ComponentProps<typeof Ionicons>["name"];

export interface BannerProps {
  icon: IconName;
  message: string;
  tone?: StatusTone;
  actionLabel?: string;
  onAction?: () => void;
}

/** Slim inline notice, e.g. "You're offline" or "3 scans waiting to sync". */
export function Banner({ icon, message, tone = "upcoming", actionLabel, onAction }: BannerProps) {
  const { colors } = useTheme();
  const palette = colors.status[tone];

  return (
    <View style={[styles.banner, { backgroundColor: palette.bg }]} accessibilityRole="alert">
      <Ionicons name={icon} size={18} color={palette.fg} />
      <Text variant="caption" style={[styles.message, { color: palette.fg }]}>
        {message}
      </Text>
      {actionLabel !== undefined && onAction !== undefined ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
          <Text variant="label" style={{ color: palette.fg, textDecorationLine: "underline" }}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
  },
  message: { flex: 1, fontWeight: "500" },
});
