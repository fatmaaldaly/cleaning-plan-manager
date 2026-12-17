import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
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
  /** Shows a thin moving bar along the bottom edge while work is in progress. */
  busy?: boolean;
}

/** Slim inline notice, e.g. "You're offline" or "3 scans waiting to sync". */
export function Banner({ icon, message, tone = "upcoming", actionLabel, onAction, busy = false }: BannerProps) {
  const { colors } = useTheme();
  const palette = colors.status[tone];

  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(180)}
      style={[styles.banner, { backgroundColor: palette.bg }]}
      accessibilityRole="alert"
    >
      <View style={styles.row}>
        <Ionicons name={icon} size={18} color={palette.fg} />
        <Text variant="caption" style={[styles.message, { color: palette.fg }]}>
          {message}
        </Text>
        {actionLabel !== undefined && onAction !== undefined ? (
          <Pressable
            onPress={onAction}
            hitSlop={12}
            accessibilityRole="button"
            style={({ pressed }) => [styles.action, { borderColor: palette.fg, opacity: pressed ? 0.6 : 1 }]}
          >
            <Text variant="label" style={{ color: palette.fg }}>
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {busy ? <ProgressSweep color={palette.fg} /> : null}
    </Animated.View>
  );
}

/** Indeterminate progress: a short segment sliding across. Holds still when reduced motion is on. */
function ProgressSweep({ color }: { color: string }) {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const offset = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion || width === 0) return;
    offset.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) }), -1, false);
    return () => cancelAnimation(offset);
  }, [offset, reduceMotion, width]);

  const segment = useAnimatedStyle(() => ({
    transform: [{ translateX: -width * 0.35 + offset.value * width * 1.35 }],
  }));

  return (
    <View
      style={styles.track}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      accessibilityRole="progressbar"
      accessibilityLabel="Syncing"
    >
      <Animated.View style={[styles.segment, { backgroundColor: color, width: width * 0.35 }, reduceMotion ? null : segment]} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.md, overflow: "hidden" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    minHeight: 44,
  },
  message: { flex: 1 },
  action: {
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  track: { height: 3, overflow: "hidden" },
  segment: { height: 3, borderRadius: radius.pill },
});
