import Ionicons from "@expo/vector-icons/Ionicons";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@/components/ui/text";
import { useTheme } from "@/theme/theme-provider";
import { narrowContentWidth, radius, spacing } from "@/theme/tokens";

export interface AuthScreenProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared frame for login, register and password reset: brand mark, title, form, footer. */
export function AuthScreen({ title, subtitle, children, footer }: AuthScreenProps) {
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={[styles.logo, { backgroundColor: colors.primary }]}>
              <Ionicons name="scan" size={28} color={colors.onPrimary} />
            </View>
            <Text variant="heading" tone="primary">
              Cleaning Plan
            </Text>
          </View>

          <View style={styles.heading}>
            <Text variant="display">{title}</Text>
            <Text tone="muted">{subtitle}</Text>
          </View>

          <View style={styles.form}>{children}</View>

          {footer === undefined ? null : <View style={styles.footer}>{footer}</View>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    gap: spacing.xl,
    ...narrowContentWidth,
  },
  brand: { flexDirection: "row", gap: spacing.md, alignItems: "center" },
  logo: { width: 56, height: 56, borderRadius: radius.plate, alignItems: "center", justifyContent: "center" },
  heading: { gap: spacing.xs },
  form: { gap: spacing.lg },
  footer: { marginTop: "auto", alignItems: "center", gap: spacing.sm },
});
