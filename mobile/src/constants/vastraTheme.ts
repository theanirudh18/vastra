export const colors = {
  primary: "#14532D",
  primaryPressed: "#0F3F22",
  primarySoft: "#E7F2EB",
  primaryMint: "#BBF7D0",
  accent: "#F59E0B",
  accentBright: "#FBBF24",
  accentSoft: "#FEF3C7",
  accentText: "#92400E",
  background: "#FAF7F0",
  surface: "#FFFFFF",
  surfaceMuted: "#F3EFE5",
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
  white: "#FFFFFF",
} as const;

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
