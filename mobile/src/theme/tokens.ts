/**
 * Design tokens. Every color, size and radius in the app comes from here,
 * so light and dark mode stay consistent.
 */

const palette = {
  teal50: "#F0FDFA",
  teal100: "#CCFBF1",
  teal600: "#0D9488",
  teal700: "#0F766E",
  teal800: "#115E59",
  teal300: "#5EEAD4",
  slate50: "#F8FAFC",
  slate100: "#F1F5F9",
  slate200: "#E2E8F0",
  slate300: "#CBD5E1",
  slate400: "#94A3B8",
  slate500: "#64748B",
  slate600: "#475569",
  slate700: "#334155",
  slate800: "#1E293B",
  slate900: "#0F172A",
  ink: "#0B1416",
  inkRaised: "#121D20",
  inkBorder: "#22322F",
  white: "#FFFFFF",
} as const;

export interface ColorScheme {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  textInverse: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  danger: string;
  dangerSoft: string;
  overlay: string;
  skeleton: string;
  /** Status colors: foreground (text/icon) and a soft background for badges. */
  status: Record<StatusTone, { fg: string; bg: string }>;
}

export type StatusTone = "done" | "due" | "overdue" | "upcoming" | "pending" | "missed";

export const lightColors: ColorScheme = {
  background: palette.slate50,
  surface: palette.white,
  surfaceMuted: palette.slate100,
  border: palette.slate200,
  text: palette.slate900,
  textMuted: palette.slate500,
  textInverse: palette.white,
  primary: palette.teal700,
  primaryPressed: palette.teal800,
  primarySoft: palette.teal50,
  onPrimary: palette.white,
  danger: "#DC2626",
  dangerSoft: "#FEF2F2",
  overlay: "rgba(15, 23, 42, 0.55)",
  skeleton: palette.slate200,
  status: {
    done: { fg: "#15803D", bg: "#DCFCE7" },
    due: { fg: "#B45309", bg: "#FEF3C7" },
    overdue: { fg: "#B91C1C", bg: "#FEE2E2" },
    missed: { fg: "#B91C1C", bg: "#FEE2E2" },
    upcoming: { fg: palette.slate600, bg: palette.slate100 },
    pending: { fg: "#6D28D9", bg: "#EDE9FE" },
  },
};

export const darkColors: ColorScheme = {
  background: palette.ink,
  surface: palette.inkRaised,
  surfaceMuted: "#18262A",
  border: palette.inkBorder,
  text: "#E7EEF0",
  textMuted: "#8FA3A9",
  textInverse: palette.slate900,
  primary: "#2DD4BF",
  primaryPressed: palette.teal300,
  primarySoft: "#0F2F2C",
  onPrimary: "#042F2B",
  danger: "#F87171",
  dangerSoft: "#3A1416",
  overlay: "rgba(0, 0, 0, 0.6)",
  skeleton: "#1F2E31",
  status: {
    done: { fg: "#4ADE80", bg: "#123222" },
    due: { fg: "#FBBF24", bg: "#3A2C0C" },
    overdue: { fg: "#F87171", bg: "#3A1416" },
    missed: { fg: "#F87171", bg: "#3A1416" },
    upcoming: { fg: "#A9B8BD", bg: "#1C2A2E" },
    pending: { fg: "#C4B5FD", bg: "#2A2145" },
  },
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: "700", letterSpacing: -0.4 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: "700", letterSpacing: -0.2 },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: "600" },
  body: { fontSize: 15, lineHeight: 21, fontWeight: "400" },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontWeight: "600" },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: "400" },
  label: { fontSize: 12, lineHeight: 16, fontWeight: "600", letterSpacing: 0.4 },
} as const;

export type TypographyVariant = keyof typeof typography;

/**
 * Content width on tablets. Screens stay full width on phones; on an iPad their content is
 * centred and capped so cards and buttons don't stretch across the whole screen.
 */
export const layout = {
  contentMaxWidth: 720,
  narrowMaxWidth: 480,
} as const;

/** Spread into a content container style: full width, capped and centred on wide screens. */
export const contentWidth = { width: "100%", maxWidth: layout.contentMaxWidth, alignSelf: "center" } as const;
export const narrowContentWidth = { width: "100%", maxWidth: layout.narrowMaxWidth, alignSelf: "center" } as const;
