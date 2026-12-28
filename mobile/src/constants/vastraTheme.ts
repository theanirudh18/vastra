export type ThemeMode = "system" | "light" | "dark";
export type ResolvedThemeScheme = "light" | "dark";

export const lightColors = {
  primary: "#14532D",
  primaryPressed: "#0F3F22",
  primaryText: "#14532D",
  primarySoft: "#E7F2EB",
  primarySoftBorder: "#C6DEC9",
  primaryMint: "#BBF7D0",
  accent: "#F59E0B",
  accentBright: "#FBBF24",
  accentSoft: "#FEF3C7",
  accentBorder: "#FCD34D",
  accentText: "#92400E",
  onAccent: "#14261B",
  background: "#FAF7F0",
  surface: "#FFFFFF",
  surfaceMuted: "#F3EFE5",
  skeleton: "#E7DFCF",
  text: "#14261B",
  textSecondary: "#4A5A50",
  textMuted: "#6B786F",
  border: "#E2DACB",
  borderStrong: "#C9BEA9",
  danger: "#B42318",
  dangerSoft: "#FEE4E2",
  dangerBorder: "#FECDCA",
  info: "#1D4ED8",
  infoSoft: "#DBEAFE",
  infoBorder: "#BFDBFE",
  headerBg: "#14532D",
  heroBg: "#14532D",
  heroBorder: "#14532D",
  white: "#FFFFFF",
} as const;

export const darkColors: ThemeColors = {
  primary: "#16803C",
  primaryPressed: "#14532D",
  primaryText: "#4ADE80",
  primarySoft: "#172A1E",
  primarySoftBorder: "#245435",
  primaryMint: "#A7F3D0",
  accent: "#F59E0B",
  accentBright: "#FCD34D",
  accentSoft: "#2E2410",
  accentBorder: "#6B4E16",
  accentText: "#FCD34D",
  onAccent: "#141917",
  background: "#0E1110",
  surface: "#181D1B",
  surfaceMuted: "#222825",
  skeleton: "#2A322E",
  text: "#F4F6F5",
  textSecondary: "#B4BEB8",
  textMuted: "#85928B",
  border: "#2B332F",
  borderStrong: "#3C4741",
  danger: "#FCA5A5",
  dangerSoft: "#2F1515",
  dangerBorder: "#6E2323",
  info: "#93C5FD",
  infoSoft: "#142038",
  infoBorder: "#274073",
  headerBg: "#141A17",
  heroBg: "#14532D",
  heroBorder: "#1F7A42",
  white: "#FFFFFF",
};

export type ThemeColors = {
  [K in keyof typeof lightColors]: string;
};

// Backwards-compatible default export for fixed-brand surfaces (splash / share PNG).
export const colors: ThemeColors = lightColors;

export function resolveThemeScheme(
  mode: ThemeMode,
  systemScheme: string | null | undefined
): ResolvedThemeScheme {
  if (mode === "dark") return "dark";
  if (mode === "light") return "light";
  return systemScheme === "dark" ? "dark" : "light";
}

export function getThemeColors(scheme: ResolvedThemeScheme): ThemeColors {
  return scheme === "dark" ? darkColors : lightColors;
}

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 20,
  xl: 24,
} as const;

export const cardShadow = {
  shadowColor: "#14261B",
  shadowOpacity: 0.06,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
} as const;
