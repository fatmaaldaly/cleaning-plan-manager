import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/theme-provider";
import { radius, spacing } from "@/theme/tokens";
import { Button } from "./button";
import { Text } from "./text";

type IconName = ComponentProps<typeof Ionicons>["name"];

export interface EmptyStateProps {
  icon: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: "neutral" | "danger";
}

/** Centered illustration + message for empty lists and errors. */
export function EmptyState({ icon, title, message, actionLabel, onAction, tone = "neutral" }: EmptyStateProps) {
  const { colors } = useTheme();
  const iconColor = tone === "danger" ? colors.danger : colors.primary;
  const iconBackground = tone === "danger" ? colors.dangerSoft : colors.primarySoft;

  return (
    <View style={styles.container} accessibilityRole="summary">
      <View style={[styles.iconCircle, { backgroundColor: iconBackground }]}>
        <Ionicons name={icon} size={32} color={iconColor} />
      </View>
      <Text variant="heading" align="center">
        {title}
      </Text>
      {message === undefined ? null : (
        <Text tone="muted" align="center" style={styles.message}>
          {message}
        </Text>
      )}
      {actionLabel !== undefined && onAction !== undefined ? (
        <Button label={actionLabel} onPress={onAction} variant="secondary" size="md" style={styles.action} />
      ) : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon="cloud-offline-outline"
      tone="danger"
      title="Something went wrong"
      message={message}
      {...(onRetry === undefined ? {} : { actionLabel: "Try again", onAction: onRetry })}
    />
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "center", paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl, gap: spacing.sm },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  message: { maxWidth: 300 },
  action: { marginTop: spacing.md, minWidth: 160 },
});
