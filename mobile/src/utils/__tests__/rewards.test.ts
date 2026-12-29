import type { Badge } from "@/types/auth";
import {
  DEMO_REWARD_NOTICE,
  getBadgeModalMode,
  getHexBadgePalette,
  getLatestUnlockedBadgeIndex,
} from "@/utils/rewards";

function makeBadge(key: string, minKg: number, earned: boolean, rewardClaimed = false): Badge {
  return {
    id: Math.round(minKg),
    key,
    name: key,
    description: "",
    icon: "",
    min_kg: minKg,
    earned,
    earned_at: earned ? "2026-12-28T10:00:00.000Z" : null,
    rewardClaimed,
    rewardCode: rewardClaimed ? "VST-BEG-ABCD-1234" : null,
    reward: null,
  };
}

describe("rewards utilities", () => {
  it("selects the highest-milestone earned badge as centered latest unlocked", () => {
    const badges = [
      makeBadge("beginner", 1, true),
      makeBadge("helper", 5, true),
      makeBadge("supporter", 10, false),
    ];
    expect(getLatestUnlockedBadgeIndex(badges)).toBe(1);
  });

  it("falls back to index 0 when no badges are unlocked", () => {
    const badges = [makeBadge("beginner", 1, false), makeBadge("helper", 5, false)];
    expect(getLatestUnlockedBadgeIndex(badges)).toBe(0);
  });

  it("never reports claimable for a locked badge", () => {
    expect(getBadgeModalMode(makeBadge("supporter", 10, false, false))).toBe("locked");
    expect(getBadgeModalMode(makeBadge("supporter", 10, false, true))).toBe("locked");
    expect(getBadgeModalMode(makeBadge("beginner", 1, true, false))).toBe("claimable");
    expect(getBadgeModalMode(makeBadge("beginner", 1, true, true))).toBe("claimed");
  });

  it("uses grey palette for locked badges and coloured palettes for unlocked badges", () => {
    const lockedLight = getHexBadgePalette("beginner", false, false);
    const lockedDark = getHexBadgePalette("beginner", false, true);
    const unlocked = getHexBadgePalette("beginner", true, false);
    const unlockedHero = getHexBadgePalette("hero", true, false);

    expect(lockedLight.outer).not.toBe(unlocked.outer);
    expect(lockedDark.outer).not.toBe(unlocked.outer);
    expect(unlocked.outer).not.toBe(unlockedHero.outer);
    expect(DEMO_REWARD_NOTICE).toBe("Demo, not redeemable");
  });
});
