import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCurrentUser } from "@/auth/auth-provider";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FloorPlate } from "@/components/ui/floor-plate";
import { EmptyState } from "@/components/ui/state-views";
import { Text } from "@/components/ui/text";
import { lookupRoom } from "@/features/rooms/rooms-cache";
import { useMyRooms } from "@/features/rooms/use-my-rooms";
import { CHECKLIST, type ChecklistKey } from "@/features/scan/checklist";
import { formatTime } from "@/lib/format";
import { useSync } from "@/offline/sync-provider";
import { useTheme } from "@/theme/theme-provider";
import { contentWidth, fonts, radius, spacing } from "@/theme/tokens";

type Params = { qrToken?: string; roomId?: string; scannedAt?: string };

export default function ConfirmScreen() {
  const params = useLocalSearchParams<Params>();
  const qrToken = params.qrToken ?? "";
  const roomId = params.roomId === undefined || params.roomId === "" ? null : params.roomId;
  const scannedAt = params.scannedAt ?? "";

  if (qrToken === "" || Number.isNaN(Date.parse(scannedAt))) {
    return (
      <SafeAreaView style={styles.center} edges={["bottom"]}>
        <EmptyState
          icon="qr-code-outline"
          title="No scan to confirm"
          message="Scan a room's QR code to record a cleaning."
          actionLabel="Scan a room"
          onAction={() => router.replace("/scan")}
        />
      </SafeAreaView>
    );
  }

  return <ConfirmForm qrToken={qrToken} roomId={roomId} scannedAt={scannedAt} />;
}

function ConfirmForm({ qrToken, roomId, scannedAt }: { qrToken: string; roomId: string | null; scannedAt: string }) {
  const { colors } = useTheme();
  const user = useCurrentUser();
  const { enqueue, isOnline } = useSync();
  const rooms = useMyRooms();

  const [checked, setChecked] = useState<ReadonlySet<ChecklistKey>>(new Set());
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [takingPhoto, setTakingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const room = roomId === null ? null : lookupRoom(user.id, roomId);
  const slot =
    roomId === null
      ? undefined
      : rooms.data?.items
          .filter((item) => item.room.id === roomId)
          .find((item) => {
            const at = Date.parse(scannedAt);
            return at >= Date.parse(item.windowStartsAt) && at <= Date.parse(item.windowEndsAt);
          });
  const assignedToday = roomId !== null && rooms.data?.items.some((item) => item.room.id === roomId) === true;
  const notOnList = rooms.data !== undefined && roomId !== null && !assignedToday;

  const toggle = (key: ChecklistKey) =>
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const allChecked = checked.size === CHECKLIST.length;
  const toggleAll = () => setChecked(allChecked ? new Set() : new Set(CHECKLIST.map((item) => item.key)));

  const takePhoto = async () => {
    setTakingPhoto(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Camera access needed", "Allow camera access in Settings to attach a proof photo.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.6 });
      const asset = result.canceled ? undefined : result.assets[0];
      if (asset !== undefined) setPhotoUri(asset.uri);
    } catch {
      Alert.alert("Couldn't open the camera", "Please try again.");
    } finally {
      setTakingPhoto(false);
    }
  };

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      const scan = await enqueue({
        qrToken,
        roomId,
        roomName: room?.name ?? null,
        scannedAt,
        checklist: CHECKLIST.map((item) => item.key).filter((key) => checked.has(key)),
        photoUri,
      });
      router.replace({ pathname: "/done", params: { scanId: scan.id } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The scan could not be saved. Please try again.");
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.roomCard}>
          {room === null ? (
            <View style={[styles.roomIcon, { backgroundColor: colors.surfaceMuted }]}>
              <Ionicons name="qr-code" size={26} color={colors.textMuted} />
            </View>
          ) : (
            <FloorPlate floor={room.floor} size="lg" />
          )}
          <View style={styles.roomText}>
            <View style={styles.scannedRow}>
              <Ionicons name="checkmark-circle" size={16} color={colors.status.done.fg} />
              <Text variant="captionStrong" style={{ color: colors.status.done.fg }}>
                Scanned at {formatTime(scannedAt)}
              </Text>
            </View>
            <Text variant="title" numberOfLines={2}>
              {room?.name ?? "Room"}
            </Text>
            <Text tone="muted" variant="caption">
              {room === null ? "Room details will be confirmed when the scan syncs" : `Floor ${room.floor}`}
              {slot === undefined ? "" : `, window ${slot.window.start} – ${slot.window.end}`}
            </Text>
          </View>
        </Card>

        {notOnList ? (
          <Banner
            icon="alert-circle-outline"
            tone="due"
            message="This room isn't on your list for today. The scan will only count if you're assigned to it."
          />
        ) : null}
        {isOnline ? null : (
          <Banner
            icon="cloud-offline-outline"
            tone="pending"
            message="You're offline. The scan is saved on this phone and syncs automatically."
          />
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text variant="heading">Checklist</Text>
            <Pressable onPress={toggleAll} hitSlop={12} accessibilityRole="button">
              <Text variant="caption" tone="primary" style={styles.bold}>
                {allChecked ? "Clear all" : "Mark all"}
              </Text>
            </Pressable>
          </View>
          <Card style={styles.list}>
            {CHECKLIST.map((item, index) => {
              const on = checked.has(item.key);
              return (
                <Pressable
                  key={item.key}
                  onPress={() => toggle(item.key)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={item.label}
                  style={({ pressed }) => [
                    styles.item,
                    index > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border } : null,
                    pressed ? { backgroundColor: colors.surfaceMuted } : null,
                  ]}
                >
                  <Ionicons name={item.icon} size={20} color={on ? colors.primary : colors.textMuted} />
                  <Text style={styles.flex}>{item.label}</Text>
                  <View
                    style={[
                      styles.checkbox,
                      { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : "transparent" },
                    ]}
                  >
                    {on ? <Ionicons name="checkmark" size={16} color={colors.onPrimary} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </Card>
        </View>

        <View style={styles.section}>
          <Text variant="heading">
            Proof photo{" "}
            <Text variant="caption" tone="muted">
              (optional)
            </Text>
          </Text>
          {photoUri === null ? (
            <Pressable
              onPress={() => void takePhoto()}
              disabled={takingPhoto}
              accessibilityRole="button"
              accessibilityLabel="Take a proof photo"
              style={({ pressed }) => [
                styles.photoPlaceholder,
                { borderColor: colors.border, backgroundColor: pressed ? colors.surfaceMuted : colors.surface },
              ]}
            >
              <Ionicons name="camera-outline" size={28} color={colors.primary} />
              <Text variant="bodyStrong" tone="primary">
                Take a photo
              </Text>
              <Text variant="caption" tone="muted">
                Show the room after cleaning
              </Text>
            </Pressable>
          ) : (
            <View>
              <Image source={{ uri: photoUri }} style={styles.photo} contentFit="cover" accessibilityLabel="Proof photo" />
              <View style={styles.photoActions}>
                <Button label="Retake" icon="camera-reverse-outline" variant="secondary" size="md" onPress={() => void takePhoto()} style={styles.flex} />
                <Button label="Remove" icon="trash-outline" variant="danger" size="md" onPress={() => setPhotoUri(null)} style={styles.flex} />
              </View>
            </View>
          )}
        </View>

        {error === null ? null : <Banner icon="alert-circle-outline" tone="overdue" message={error} />}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
        <View style={styles.footerInner}>
          <Button label="Record cleaning" icon="checkmark-done" onPress={() => void submit()} loading={saving} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, justifyContent: "center" },
  flex: { flex: 1 },
  bold: { fontFamily: fonts.bodyBold },
  content: { ...contentWidth, padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  roomCard: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  roomIcon: { width: 64, height: 64, borderRadius: radius.plate, alignItems: "center", justifyContent: "center" },
  roomText: { flex: 1, gap: spacing.xxs },
  scannedRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  section: { gap: spacing.md },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  list: { padding: 0, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, minHeight: 56 },
  checkbox: { width: 26, height: 26, borderRadius: radius.sm, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  photoPlaceholder: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xl,
    gap: spacing.xs,
  },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.md },
  photoActions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  footer: { padding: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth },
  footerInner: { ...contentWidth },
});
