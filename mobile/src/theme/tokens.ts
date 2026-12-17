/**
 * Design tokens. Every color, size and radius in the app comes from here,
 * so light and dark mode stay consistent.
 */

/**
 * "Back-of-house wayfinding": signage blue on cool neutrals. The same values live in
 * dashboard/src/index.css, so both apps share one palette.
 */
const palette = {
  blue50: "#E8EDFA",
  blue600: "#23408E",
  blue700: "#1B3270",
  blue300: "#8EA6F2",
  blue200: "#B3C3F7",
  blueNight: "#1C2540",
  canvas: "#F6F7F9",
  white: "#FFFFFF",
  muted: "#F0F2F5",
  line: "#E3E6EC",
  ink: "#1A1F2B",
  inkMuted: "#5B6474",
  night: "#0F131B",
  nightRaised: "#171C26",
  nightMuted: "#1D2330",
  nightLine: "#262D3A",
  nightInk: "#E8ECF3",
  nightInkMuted: "#98A2B3",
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
  /** Ink-tinted shadow for floating surfaces (sheets, toasts, the scan confirmation). */
  shadow: string;
  /** Status colors: foreground (text/icon) and a soft background for badges. */
  status: Record<StatusTone, { fg: string; bg: string }>;
}

export type StatusTone = "done" | "due" | "overdue" | "upcoming" | "pending" | "missed";

export const lightColors: ColorScheme = {
  background: palette.canvas,
  surface: palette.white,
  surfaceMuted: palette.muted,
  border: palette.line,
  text: palette.ink,
  textMuted: palette.inkMuted,
  textInverse: palette.white,
  primary: palette.blue600,
  primaryPressed: palette.blue700,
  primarySoft: palette.blue50,
  onPrimary: palette.white,
  danger: "#B42318",
  dangerSoft: "#FEE4E2",
  overlay: "rgba(26, 31, 43, 0.55)",
  skeleton: "#E9ECF1",
  shadow: palette.ink,
  status: {
    done: { fg: "#15803D", bg: "#DCFCE7" },
    due: { fg: "#B45309", bg: "#FEF3C7" },
    overdue: { fg: "#B42318", bg: "#FEE4E2" },
    missed: { fg: "#B42318", bg: "#FEE4E2" },
    upcoming: { fg: palette.inkMuted, bg: palette.muted },
    pending: { fg: "#475467", bg: "#EEF1F5" },
  },
};

export const darkColors: ColorScheme = {
  background: palette.night,
  surface: palette.nightRaised,
  surfaceMuted: palette.nightMuted,
  border: palette.nightLine,
  text: palette.nightInk,
  textMuted: palette.nightInkMuted,
  textInverse: palette.night,
  primary: palette.blue300,
  primaryPressed: palette.blue200,
  primarySoft: palette.blueNight,
  onPrimary: palette.night,
  danger: "#F97066",
  dangerSoft: "#3B1513",
  overlay: "rgba(0, 0, 0, 0.6)",
  skeleton: "#1F2531",
  shadow: "#000000",
  status: {
    done: { fg: "#4ADE80", bg: "#12301F" },
    due: { fg: "#FBBF24", bg: "#3A2A0A" },
    overdue: { fg: "#F97066", bg: "#3B1513" },
    missed: { fg: "#F97066", bg: "#3B1513" },
    upcoming: { fg: palette.nightInkMuted, bg: palette.nightMuted },
    pending: { fg: "#B4BECC", bg: "#222936" },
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

/** Radius by role: badges/inputs 6, buttons/cards 10, sheets 16; the room plate keeps a 4px sign corner. */
export const radius = {
  plate: 4,
  sm: 6,
  md: 10,
  lg: 12,
  xl: 16,
  pill: 999,
} as const;

/** Loaded in the root layout. Overpass (road-sign lettering) for names and numbers, Atkinson Hyperlegible for reading. */
export const fonts = {
  display: "Overpass_700Bold",
  displayMedium: "Overpass_600SemiBold",
  body: "AtkinsonHyperlegible_400Regular",
  bodyBold: "AtkinsonHyperlegible_700Bold",
} as const;

/** Type scale on a 1.25 ratio (12 / 14 / 16 / 20 / 25 / 31). Weight comes from the font file, not fontWeight. */
export const typography = {
  display: { fontFamily: fonts.display, fontSize: 31, lineHeight: 36, letterSpacing: -0.4 },
  title: { fontFamily: fonts.display, fontSize: 25, lineHeight: 30, letterSpacing: -0.2 },
  heading: { fontFamily: fonts.displayMedium, fontSize: 20, lineHeight: 26 },
  plate: { fontFamily: fonts.display, fontSize: 20, lineHeight: 24, fontVariant: ["tabular-nums"] },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 23 },
  caption: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  captionStrong: { fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.bodyBold, fontSize: 12, lineHeight: 16 },
} as const;

/** Floating surfaces only; resting surfaces are flat with a 1px border. */
export const elevation = {
  overlay: { shadowOpacity: 0.12, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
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
