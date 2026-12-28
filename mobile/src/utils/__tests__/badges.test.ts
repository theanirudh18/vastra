import type { Badge } from "@/types/auth";
import { getInitials, getNextBadgeProgress } from "@/utils/badges";

const sampleBadges: Badge[] = [
  {
    id: 1,
    key: "beginner",
    name: "Beginner",
    description: "",
    icon: "🟢",
    min_kg: 1,
    earned: true,
    earned_at: "2026-12-01T00:00:00.000Z",
  },
  {
    id: 2,
    key: "helper",
    name: "Helper",
    description: "",
    icon: "🔵",
    min_kg: 5,
    earned: false,
    earned_at: null,
  },
];

describe("badge utilities", () => {
  it("computes next badge progress and remaining kg", () => {
    const progress = getNextBadgeProgress(sampleBadges, 2.5);
    expect(progress.earnedCount).toBe(1);
    expect(progress.nextBadge?.key).toBe("helper");
    expect(progress.progressPercent).toBe(50);
    expect(progress.remainingKg).toBe(2.5);
  });

  it("handles empty badges list cleanly", () => {
    const progress = getNextBadgeProgress([], 10);
    expect(progress.nextBadge).toBeNull();
    expect(progress.earnedCount).toBe(0);
    expect(progress.progressPercent).toBe(0);
  });

  it("handles all badges unlocked", () => {
    const allEarned = sampleBadges.map((b) => ({ ...b, earned: true }));
    const progress = getNextBadgeProgress(allEarned, 12);
    expect(progress.nextBadge).toBeNull();
    expect(progress.progressPercent).toBe(100);
    expect(progress.remainingKg).toBe(0);
    expect(progress.earnedCount).toBe(2);
  });

  it("builds initials safely", () => {
    expect(getInitials("Alice Smith")).toBe("AS");
    expect(getInitials("  ram  ")).toBe("R");
    expect(getInitials("   ")).toBe("U");
  });
});
