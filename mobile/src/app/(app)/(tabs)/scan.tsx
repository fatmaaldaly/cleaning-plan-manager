import Ionicons from "@expo/vector-icons/Ionicons";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import * as Haptics from "expo-haptics";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import { ActivityIndicator, AppState, Linking, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { EmptyState } from "@/components/ui/state-views";
import { Text } from "@/components/ui/text";
import { parseRoomQr } from "@/features/scan/qr";
import { useTheme } from "@/theme/theme-provider";
import { lightColors, radius, spacing } from "@/theme/tokens";

const FRAME_SIZE = 248;
const ERROR_VISIBLE_MS = 2500;
/** How long the green "got it" confirmation shows before the checklist opens. */
const SUCCESS_VISIBLE_MS = 600;
const MASK = "rgba(0, 0, 0, 0.55)";

export default function ScanScreen() {
  const { colors } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [active, setActive] = useState(false);
  const [torch, setTorch] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [success, setSuccess] = useState(false);
  const locked = useRef(false);
  const lastInvalid = useRef<string | null>(null);

  // The camera only runs while this tab is visible and the app is in the foreground.
  useFocusEffect(
    useCallback(() => {
      locked.current = false;
      lastInvalid.current = null;
      setSuccess(false);
      setActive(AppState.currentState === "active");
      const subscription = AppState.addEventListener("change", (state) => setActive(state === "active"));
      return () => {
        subscription.remove();
        setActive(false);
        setTorch(false);
      };
    }, []),
  );

  useEffect(() => {
    if (!invalid) return;
    const timer = setTimeout(() => {
      setInvalid(false);
      lastInvalid.current = null;
    }, ERROR_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [invalid]);

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (locked.current) return;
    // The timestamp of the cleaning is the moment the QR code was read.
    const scannedAt = new Date().toISOString();
    const room = parseRoomQr(data);

    if (room === null) {
      if (lastInvalid.current === data) return; // same wrong code still in view
      lastInvalid.current = data;
      setInvalid(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    locked.current = true;
    setInvalid(false);
    setSuccess(true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTimeout(() => {
      router.push({
        pathname: "/confirm",
        params: { qrToken: room.qrToken, roomId: room.roomId ?? "", scannedAt },
      });
    }, SUCCESS_VISIBLE_MS);
  };

  const frameColor = success ? colors.status.done.fg : invalid ? colors.danger : "#FFFFFF";

  if (permission === null) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="camera-outline"
          title="Camera access needed"
          message={
            permission.canAskAgain
              ? "Cleanings are recorded by scanning the QR code in each room. Allow camera access to start."
              : "Camera access is turned off for this app. Turn it on in Settings to scan room QR codes."
          }
          actionLabel={permission.canAskAgain ? "Allow camera" : "Open Settings"}
          onAction={() => void (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
        />
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.fill}>
      {active ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={onScanned}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.black]} />
      )}

      {/* Dim everything but the scan window, so it's obvious where to aim. */}
      <View style={styles.centered} pointerEvents="none">
        <View style={styles.mask} />
      </View>

      <View style={styles.centered} pointerEvents="none">
        <View style={styles.frame}>
          <Corner position="topLeft" color={frameColor} />
          <Corner position="topRight" color={frameColor} />
          <Corner position="bottomLeft" color={frameColor} />
          <Corner position="bottomRight" color={frameColor} />
          {success ? (
            <Animated.View entering={FadeIn.duration(150)} style={[styles.successFill, { backgroundColor: colors.status.done.fg }]}>
              <Animated.View entering={ZoomIn.springify().damping(14)}>
                <Ionicons name="checkmark" size={88} color="#FFFFFF" />
              </Animated.View>
            </Animated.View>
          ) : null}
        </View>
      </View>

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topBar}>
          <View style={styles.flex}>
            <Text variant="title" style={styles.light}>
              Scan room QR
            </Text>
            <Text variant="caption" style={styles.lightMuted}>
              The code is on the sign by the door
            </Text>
          </View>
          <Pressable
            onPress={() => setTorch((value) => !value)}
            accessibilityRole="switch"
            accessibilityLabel="Flashlight"
            accessibilityState={{ checked: torch }}
            style={[styles.roundButton, torch ? { backgroundColor: "#FFFFFF" } : null]}
          >
            <Ionicons name={torch ? "flashlight" : "flashlight-outline"} size={22} color={torch ? lightColors.text : "#FFFFFF"} />
          </Pressable>
        </View>

        <View style={styles.bottom} accessibilityLiveRegion="polite">
          {success ? (
            <View style={[styles.pill, { backgroundColor: colors.status.done.fg }]}>
              <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
              <Text variant="bodyStrong" style={styles.light}>
                Room code found
              </Text>
            </View>
          ) : invalid ? (
            <View style={[styles.pill, { backgroundColor: colors.danger }]}>
              <Ionicons name="alert-circle" size={20} color="#FFFFFF" />
              <Text variant="bodyStrong" style={styles.light}>
                That isn&apos;t a room QR code
              </Text>
            </View>
          ) : (
            <View style={styles.pill}>
              <Ionicons name="scan-outline" size={20} color="#FFFFFF" />
              <Text variant="bodyStrong" style={styles.light}>
                Point the camera at the code
              </Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

type CornerPosition = "topLeft" | "topRight" | "bottomLeft" | "bottomRight";

function Corner({ position, color }: { position: CornerPosition; color: string }) {
  return <View style={[styles.corner, cornerStyles[position], { borderColor: color }]} />;
}

const CORNER = 36;
/** Thick enough to cover any phone or tablet screen around the window. */
const MASK_BORDER = 1200;
const BORDER = 5;

const cornerStyles = StyleSheet.create({
  topLeft: { top: 0, left: 0, borderTopWidth: BORDER, borderLeftWidth: BORDER, borderTopLeftRadius: radius.lg },
  topRight: { top: 0, right: 0, borderTopWidth: BORDER, borderRightWidth: BORDER, borderTopRightRadius: radius.lg },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: BORDER, borderLeftWidth: BORDER, borderBottomLeftRadius: radius.lg },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: BORDER,
    borderRightWidth: BORDER,
    borderBottomRightRadius: radius.lg,
  },
});

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: "#000000" },
  flex: { flex: 1, gap: spacing.xxs },
  black: { backgroundColor: "#000000" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  overlay: { flex: 1, justifyContent: "space-between" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  light: { color: "#FFFFFF" },
  lightMuted: { color: "rgba(255, 255, 255, 0.75)" },
  roundButton: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  centered: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  mask: {
    width: FRAME_SIZE + MASK_BORDER * 2,
    height: FRAME_SIZE + MASK_BORDER * 2,
    borderWidth: MASK_BORDER,
    borderColor: MASK,
    borderRadius: MASK_BORDER + radius.lg,
  },
  frame: { width: FRAME_SIZE, height: FRAME_SIZE, alignItems: "center", justifyContent: "center" },
  successFill: {
    width: FRAME_SIZE - 24,
    height: FRAME_SIZE - 24,
    borderRadius: radius.xl,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.92,
  },
  corner: { position: "absolute", width: CORNER, height: CORNER },
  bottom: { alignItems: "center", paddingBottom: spacing.xl, paddingHorizontal: spacing.lg },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    minHeight: 48,
  },
});
