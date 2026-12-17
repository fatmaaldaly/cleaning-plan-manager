import QRCode from "qrcode";

/**
 * Room QR codes encode `cleaningplan://room/<roomId>?t=<qrToken>`. The mobile app parses this
 * exact format (mobile/src/features/scan/qr.ts). The token is the secret the API checks;
 * the room id only lets the app name the room while offline.
 */
export function buildRoomQr(roomId: string, qrToken: string): string {
  return `cleaningplan://room/${roomId}?t=${qrToken}`;
}

/** PNG data URL of a room's QR code, sized for printing. */
export function roomQrDataUrl(roomId: string, qrToken: string, width = 512): Promise<string> {
  return QRCode.toDataURL(buildRoomQr(roomId, qrToken), {
    errorCorrectionLevel: "M",
    margin: 1,
    width,
    color: { dark: "#0F172A", light: "#FFFFFF" },
  });
}
