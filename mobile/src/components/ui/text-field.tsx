import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type Ref } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";
import { useTheme } from "@/theme/theme-provider";
import { radius, spacing, typography } from "@/theme/tokens";
import { Text } from "./text";

export interface TextFieldProps extends Omit<TextInputProps, "style"> {
  label: string;
  error?: string | null;
  /** Shows a show/hide toggle and masks the value. */
  secret?: boolean;
  ref?: Ref<TextInputInstance>;
}

export function TextField({ label, error, secret = false, ref, onFocus, onBlur, ...props }: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;

  return (
    <View style={styles.wrapper}>
      <Text variant="label" tone="muted">
        {label.toUpperCase()}
      </Text>
      <View style={[styles.inputRow, { borderColor, backgroundColor: colors.surface }]}>
        <TextInput
          ref={ref}
          {...props}
          accessibilityLabel={label}
          secureTextEntry={secret && hidden}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, typography.body, { color: colors.text }]}
        />
        {secret ? (
          <Pressable
            onPress={() => setHidden((value) => !value)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
          >
            <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs + 2 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md + 2,
    minHeight: 52,
    gap: spacing.sm,
  },
  input: { flex: 1, paddingVertical: spacing.md },
});
