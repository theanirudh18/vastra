export type ThemeMode = "system" | "light" | "dark";
export type ResolvedThemeScheme = "light" | "dark";

export const lightColors = {
  primary: "#14532D",
  primaryPressed: "#0F3F22",
  primaryText: "#14532D",
  primarySoft: "#ECF4EF",
  primarySoftBorder: "#C8DDD0",
  primaryMint: "#C7E6D2",
  accent: "#E5A124",
  accentBright: "#F5C45E",
  accentSoft: "#FDF6E7",
  accentBorder: "#F0D9A2",
  accentText: "#8A5308",
  onAccent: "#1A1408",
  background: "#F7F8F7",
  surface: "#FFFFFF",
  surfaceMuted: "#F0F2F0",
  skeleton: "#E5E9E6",
  text: "#111814",
  textSecondary: "#526058",
  textMuted: "#7A877F",
  border: "#E3E7E4",
  borderStrong: "#CDD4CF",
  danger: "#B42318",
  dangerSoft: "#FEF3F2",
  dangerBorder: "#FECDCA",
  info: "#1F5F5B",
  infoSoft: "#EDF5F4",
  infoBorder: "#C3DCDA",
  headerBg: "#14532D",
  heroBg: "#14532D",
  heroBorder: "#14532D",
  white: "#FFFFFF",
} as const;

export const darkColors: ThemeColors = {
  primary: "#16803C",
  primaryPressed: "#14532D",
  primaryText: "#4ADE80",
  primarySoft: "#13261A",
  primarySoftBorder: "#234731",
  primaryMint: "#A7F3D0",
  accent: "#E5A124",
  accentBright: "#F5C45E",
  accentSoft: "#282011",
  accentBorder: "#5A441A",
  accentText: "#F5C45E",
  onAccent: "#141917",
  background: "#0C0F0E",
  surface: "#151A18",
  surfaceMuted: "#1D2421",
  skeleton: "#262E2A",
  text: "#F3F5F4",
  textSecondary: "#AAB5AF",
  textMuted: "#7F8C85",
  border: "#232B27",
  borderStrong: "#333E38",
  danger: "#FCA5A5",
  dangerSoft: "#2A1414",
  dangerBorder: "#5C2222",
  info: "#7ED3CC",
  infoSoft: "#122423",
  infoBorder: "#234946",
  headerBg: "#111614",
  heroBg: "#14532D",
  heroBorder: "#1F6B3E",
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
