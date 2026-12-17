import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, View } from "react-native";
import type { MyRoom } from "@/api/schemas";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Text } from "@/components/ui/text";
import { formatTime } from "@/lib/format";
import { useTheme } from "@/theme/theme-provider";
import { radius, spacing } from "@/theme/tokens";
import type { DisplayStatus } from "./room-status";

export interface RoomCardProps {
  room: MyRoom;
  status: DisplayStatus;
}

export function RoomCard({ room, status }: RoomCardProps) {
  const { colors } = useTheme();
  const accent = colors.status[status].fg;

  const detail =
    status === "done" && room.scan !== null
      ? `Cleaned at ${formatTime(room.scan.scannedAt)}`
      : status === "pending"
        ? "Scanned offline · will sync automatically"
        : `Window ${room.window.start} – ${room.window.end}`;

  return (
    <Card
      style={styles.card}
      accessibilityLabel={`${room.room.name}, floor ${room.room.floor}, ${room.window.start} to ${room.window.end}`}
    >
      <View style={[styles.accent, { backgroundColor: accent }]} />
      <View style={[styles.floor, { backgroundColor: colors.surfaceMuted }]}>
        <Text variant="label" tone="muted">
          FLOOR
        </Text>
        <Text variant="heading">{room.room.floor}</Text>
      </View>
      <View style={styles.body}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {room.room.name}
        </Text>
        <View style={styles.detailRow}>
          <Ionicons name="time-outline" size={13} color={colors.textMuted} />
          <Text variant="caption" tone="muted" numberOfLines={1} style={styles.detail}>
            {detail}
          </Text>
        </View>
        <StatusBadge status={status} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: spacing.md, overflow: "hidden", paddingLeft: spacing.lg + 4 },
  accent: { position: "absolute", left: 0, top: 0, bottom: 0, width: 4 },
  floor: { width: 52, height: 56, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  body: { flex: 1, gap: spacing.xs + 2 },
  detailRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  detail: { flex: 1 },
});
