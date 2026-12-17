import { StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/theme-provider";
import { radius, typography } from "@/theme/tokens";
import { Text } from "./text";

const SIZES = { md: 48, lg: 64 } as const;

/**
 * The floor number set like a door sign. The same plate is on the printed QR sheet and the
 * admin dashboard, so the card a cleaner sees matches the sign on the door.
 */
export function FloorPlate({ floor, size = "md" }: { floor: number; size?: keyof typeof SIZES }) {
  const { colors } = useTheme();
  const side = SIZES[size];
  return (
    <View
      accessible
      accessibilityLabel={`Floor ${floor}`}
      style={[styles.plate, { width: side, height: side, backgroundColor: colors.primary }]}
    >
      <Text style={[typography.plate, size === "lg" ? styles.large : null, { color: colors.onPrimary }]}>{floor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { borderRadius: radius.plate, alignItems: "center", justifyContent: "center" },
  large: { fontSize: 31, lineHeight: 36 },
});
