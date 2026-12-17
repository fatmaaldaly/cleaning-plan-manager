import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import type { HistoryItem } from "@/api/schemas";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FloorPlate } from "@/components/ui/floor-plate";
import { StatusBadge } from "@/components/ui/status-badge";
import { Text } from "@/components/ui/text";
import { checklistLabel } from "@/features/scan/checklist";
import { formatDayLabel, formatTime } from "@/lib/format";
import type { PendingScan } from "@/offline/types";
import { useTheme } from "@/theme/theme-provider";
import { radius, spacing } from "@/theme/tokens";

/** A scan made offline is flagged when it reached the server this long after it was scanned. */
const LATE_SYNC_MS = 5 * 60 * 1000;

export function HistoryCard({ item }: { item: HistoryItem }) {
  const { colors } = useTheme();
  const lateSync = Date.parse(item.syncedAt) - Date.parse(item.scannedAt) > LATE_SYNC_MS;

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        {item.photoUrl === null ? (
          item.room === null ? (
            <View style={[styles.thumb, styles.thumbEmpty, { backgroundColor: colors.surfaceMuted }]}>
              <Ionicons name="qr-code-outline" size={22} color={colors.textMuted} />
            </View>
          ) : (
            <FloorPlate floor={item.room.floor} />
          )
        ) : (
          <Image
            // Signed URLs change on every fetch; cache by scan id instead of by URL.
            source={{ uri: item.photoUrl, cacheKey: `scan-photo-${item.id}` }}
            style={styles.thumb}
            contentFit="cover"
            transition={150}
            recyclingKey={item.id}
            cachePolicy="memory-disk"
            accessibilityLabel={`Proof photo for ${item.room?.name ?? "room"}`}
          />
        )}
        <View style={styles.body}>
          <Text variant="plate" numberOfLines={1}>
            {item.room?.name ?? "Room"}
          </Text>
          <Text variant="caption" tone="muted">
            {formatTime(item.scannedAt)}
            {item.room === null ? "" : `, floor ${item.room.floor}`}
          </Text>
          {lateSync ? (
            <View style={styles.meta}>
              <Ionicons name="cloud-done-outline" size={13} color={colors.textMuted} />
              <Text variant="caption" tone="muted">
                Synced later, {formatDayLabel(item.syncedAt).toLowerCase()} at {formatTime(item.syncedAt)}
              </Text>
            </View>
          ) : null}
        </View>
        <StatusBadge status="done" label="Verified" />
      </View>
      {item.checklist.length > 0 ? (
        <View style={styles.tags}>
          {item.checklist.map((key) => (
            <View key={key} style={[styles.tag, { backgroundColor: colors.surfaceMuted }]}>
              <Text variant="caption" tone="muted">
                {checklistLabel(key)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

export function LocalScanCard({ scan, onDismiss }: { scan: PendingScan; onDismiss: () => void }) {
  const { colors } = useTheme();
  const rejected = scan.state === "rejected";

  return (
    <Card
      style={[
        styles.card,
        { borderColor: rejected ? colors.status.overdue.fg : colors.status.pending.fg },
        rejected ? null : styles.inTransit,
      ]}
    >
      <View style={styles.row}>
        <View style={[styles.thumb, styles.thumbEmpty, { backgroundColor: colors.status[rejected ? "overdue" : "pending"].bg }]}>
          <Ionicons
            name={rejected ? "close-circle-outline" : "cloud-upload-outline"}
            size={22}
            color={colors.status[rejected ? "overdue" : "pending"].fg}
          />
        </View>
        <View style={styles.body}>
          <Text variant="plate" numberOfLines={1}>
            {scan.roomName ?? "Room"}
          </Text>
          <Text variant="caption" tone="muted">
            {formatDayLabel(scan.scannedAt)}, {formatTime(scan.scannedAt)}
            {scan.photoPath === null ? "" : ", with photo"}
          </Text>
        </View>
        <StatusBadge status={rejected ? "overdue" : "pending"} label={rejected ? "Rejected" : "Pending sync"} />
      </View>
      {scan.error === null ? null : (
        <Text variant="caption" tone={rejected ? "danger" : "muted"}>
          {rejected ? scan.error : `Last attempt: ${scan.error}`}
        </Text>
      )}
      {rejected ? <Button label="Remove" icon="trash-outline" variant="danger" size="md" onPress={onDismiss} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  inTransit: { borderStyle: "dashed" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  thumb: { width: 48, height: 48, borderRadius: radius.plate },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
  body: { flex: 1, gap: spacing.xxs },
  meta: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2 },
  tag: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs + 1, borderRadius: radius.sm },
});
