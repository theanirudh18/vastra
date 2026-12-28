import type { Badge } from "@/types/auth";

export interface NextBadgeProgress {
  nextBadge: Badge | null;
  progressPercent: number;
  remainingKg: number;
  earnedCount: number;
}

export function getNextBadgeProgress(badges: readonly Badge[], totalKg: number): NextBadgeProgress {
  const sorted = [...badges].sort((a, b) => a.min_kg - b.min_kg);
  const earnedCount = sorted.filter((b) => b.earned).length;
  const safeKg = Math.max(0, Number.isFinite(totalKg) ? totalKg : 0);
  const nextBadge = sorted.find((b) => !b.earned) ?? null;

  if (!nextBadge) {
    return {
      nextBadge: null,
      progressPercent: sorted.length > 0 ? 100 : 0,
      remainingKg: 0,
      earnedCount,
    };
  }

  const target = nextBadge.min_kg;
  const progressPercent =
    target > 0 ? Math.min(100, Math.max(0, Math.round((safeKg / target) * 100))) : 100;
  const remainingKg = Math.max(0, Number((target - safeKg).toFixed(2)));

  return {
    nextBadge,
    progressPercent,
    remainingKg,
    earnedCount,
  };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}
