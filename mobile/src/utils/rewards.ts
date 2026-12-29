import type { Badge } from "@/types/auth";

export interface HexBadgePalette {
  outer: string;
  innerTop: string;
  innerBottom: string;
  ring: string;
  iconColor: string;
}

const UNLOCKED_PALETTES: Record<string, HexBadgePalette> = {
  beginner: {
    outer: "#166534",
    innerTop: "#22C55E",
    innerBottom: "#14532D",
    ring: "#BBF7D0",
    iconColor: "#FFFFFF",
  },
  helper: {
    outer: "#0F766E",
    innerTop: "#2DD4BF",
    innerBottom: "#115E59",
    ring: "#99F6E4",
    iconColor: "#FFFFFF",
  },
  supporter: {
    outer: "#3730A3",
    innerTop: "#6366F1",
    innerBottom: "#312E81",
    ring: "#C7D2FE",
    iconColor: "#FFFFFF",
  },
  hero: {
    outer: "#B45309",
    innerTop: "#FBBF24",
    innerBottom: "#92400E",
    ring: "#FEF3C7",
    iconColor: "#1F1606",
  },
  legend: {
    outer: "#9A3412",
    innerTop: "#FB923C",
    innerBottom: "#7C2D12",
    ring: "#FFEDD5",
    iconColor: "#FFFFFF",
  },
  super: {
    outer: "#064E3B",
    innerTop: "#34D399",
    innerBottom: "#022C22",
    ring: "#F5C45E",
    iconColor: "#FEF3C7",
  },
};

const DEFAULT_UNLOCKED_PALETTE: HexBadgePalette = {
  outer: "#14532D",
  innerTop: "#22A35A",
  innerBottom: "#0F3F22",
  ring: "#C7E6D2",
  iconColor: "#FFFFFF",
};

export const LOCKED_LIGHT_PALETTE: HexBadgePalette = {
  outer: "#9CA3AF",
  innerTop: "#E5E7EB",
  innerBottom: "#CBD5E1",
  ring: "#F3F4F6",
  iconColor: "#6B7280",
};

export const LOCKED_DARK_PALETTE: HexBadgePalette = {
  outer: "#374151",
  innerTop: "#2B3430",
  innerBottom: "#1F2623",
  ring: "#4B5563",
  iconColor: "#9CA3AF",
};

export function getHexBadgePalette(
  badgeKey: string,
  earned: boolean,
  isDark: boolean
): HexBadgePalette {
  if (!earned) {
    return isDark ? LOCKED_DARK_PALETTE : LOCKED_LIGHT_PALETTE;
  }
  return UNLOCKED_PALETTES[badgeKey] ?? DEFAULT_UNLOCKED_PALETTE;
}

export function getLatestUnlockedBadgeIndex(badges: readonly Badge[]): number {
  let latestIndex = -1;
  let highestMinKg = -Infinity;

  for (let i = 0; i < badges.length; i++) {
    const badge = badges[i];
    if (!badge.earned) continue;
    if (badge.min_kg >= highestMinKg) {
      highestMinKg = badge.min_kg;
      latestIndex = i;
    }
  }

  return latestIndex >= 0 ? latestIndex : 0;
}

export type BadgeModalMode = "locked" | "claimable" | "claimed";

export function getBadgeModalMode(badge: Badge): BadgeModalMode {
  if (!badge.earned) return "locked";
  if (badge.rewardClaimed) return "claimed";
  return "claimable";
}

export const DEMO_REWARD_NOTICE = "Demo, not redeemable";
