import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import type { MyRoom } from "@/api/schemas";
import { Card } from "@/components/ui/card";
import { FloorPlate } from "@/components/ui/floor-plate";
import { StatusBadge } from "@/components/ui/status-badge";
import { Text } from "@/components/ui/text";
import { formatTime } from "@/lib/format";
import { useTheme } from "@/theme/theme-provider";
import { spacing } from "@/theme/tokens";
import type { DisplayStatus } from "./room-status";

export interface RoomCardProps {
  room: MyRoom;
  status: DisplayStatus;
  /** Position in the list, to stagger the entry of the first few cards. */
  index?: number;
}

const MAX_STAGGERED = 8;

export function RoomCard({ room, status, index = 0 }: RoomCardProps) {
  const { colors } = useTheme();

  const detail =
    status === "done" && room.scan !== null
      ? { icon: "checkmark" as const, text: `Cleaned at ${formatTime(room.scan.scannedAt)}` }
      : status === "pending"
        ? { icon: "cloud-upload-outline" as const, text: "Scanned offline, syncs automatically" }
        : { icon: "time-outline" as const, text: `${room.window.start} – ${room.window.end}` };

  return (
    <Animated.View entering={FadeInDown.duration(220).delay(Math.min(index, MAX_STAGGERED) * 30)}>
      <Card
        style={styles.card}
        accessibilityLabel={`${room.room.name}, floor ${room.room.floor}, ${room.window.start} to ${room.window.end}`}
      >
        <FloorPlate floor={room.room.floor} />
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text variant="plate" numberOfLines={1} style={styles.name}>
              {room.room.name}
            </Text>
            <StatusBadge status={status} />
          </View>
          <View style={styles.detailRow}>
            <Ionicons name={detail.icon} size={15} color={colors.textMuted} />
            <Text variant="caption" tone="muted" numberOfLines={1} style={styles.detail}>
              {detail.text}
            </Text>
          </View>
        </View>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  body: { flex: 1, gap: spacing.xs },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  name: { flex: 1 },
  detailRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  detail: { flex: 1 },
});
