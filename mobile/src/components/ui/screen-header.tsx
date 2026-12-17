import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { spacing } from "@/theme/tokens";
import { Text } from "./text";

export interface ScreenHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
}

/** Large title block at the top of each tab. */
export function ScreenHeader({ eyebrow, title, subtitle, right }: ScreenHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        {eyebrow === undefined ? null : (
          <Text variant="label" tone="muted">
            {eyebrow.toUpperCase()}
          </Text>
        )}
        <Text variant="display" accessibilityRole="header">
          {title}
        </Text>
        {subtitle === undefined ? null : <Text tone="muted">{subtitle}</Text>}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  text: { flex: 1, gap: spacing.xxs },
});
