import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import { useTheme } from "@/theme/theme-provider";
import { typography, type TypographyVariant } from "@/theme/tokens";

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  tone?: "default" | "muted" | "primary" | "danger" | "inverse";
  align?: "left" | "center" | "right";
}

export function Text({ variant = "body", tone = "default", align, style, ...props }: TextProps) {
  const { colors } = useTheme();
  const color = {
    default: colors.text,
    muted: colors.textMuted,
    primary: colors.primary,
    danger: colors.danger,
    inverse: colors.textInverse,
  }[tone];

  return (
    <RNText
      {...props}
      maxFontSizeMultiplier={1.4}
      style={[typography[variant], { color }, align === undefined ? null : { textAlign: align }, style]}
    />
  );
}
