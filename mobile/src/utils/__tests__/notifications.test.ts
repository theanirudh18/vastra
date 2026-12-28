import type { Donation, PickupRequest } from "@/schemas/api";
import type { Badge } from "@/types/auth";
import {
  buildNotifications,
  countUnreadNotifications,
  mergeReadNotificationIds,
} from "@/utils/notifications";

const now = new Date("2026-12-28T10:00:00.000Z");

const sampleDonation: Donation = {
  id: 10,
  user_id: 1,
  bin_id: 2,
  items: 3,
  weight_kg: 6,
  points_earned: 60,
  created_at: "2026-12-28T08:00:00.000Z",
};

const sampleBadgeEarned: Badge = {
  id: 1,
  key: "beginner",
  name: "Beginner",
  description: "1 kg milestone",
  icon: "",
  min_kg: 1,
  earned: true,
  earned_at: "2026-12-28T08:01:00.000Z",
};

const sampleBadgeLocked: Badge = {
  id: 2,
  key: "supporter",
  name: "Supporter",
  description: "10 kg milestone",
  icon: "",
  min_kg: 10,
  earned: false,
  earned_at: null,
};

const samplePickup: PickupRequest = {
  id: 4,
  address: "12 MG Road",
  phone: "9876543210",
  estimated_kg: 15,
  preferred_date: "2026-12-30",
  notes: null,
  status: "scheduled",
  created_at: "2026-12-27T09:00:00.000Z",
  updated_at: "2026-12-28T09:00:00.000Z",
};

describe("notifications utilities", () => {
  it("builds notifications strictly from real earned badges, pickups, donations, and goal", () => {
    const items = buildNotifications({
      history: [sampleDonation],
      badges: [sampleBadgeEarned, sampleBadgeLocked],
      pickups: [samplePickup],
      binLabels: new Map([[2, "Central Bin (BIN02)"]]),
      monthlyGoalKg: 5,
      now,
    });

    const ids = items.map((i) => i.id);
    expect(ids).toContain("badge:beginner");
    expect(ids).not.toContain("badge:supporter");
    expect(ids).toContain("pickup:4:scheduled");
    expect(ids).toContain("donation:10");
    expect(ids).toContain("goal:2026-12:5");
    // Goal (10:00) is newest, then pickup (09:00), badge (08:01), donation (08:00)
    expect(ids).toEqual(["goal:2026-12:5", "pickup:4:scheduled", "badge:beginner", "donation:10"]);
  });

  it("omits monthly goal notification when goal is not reached", () => {
    const items = buildNotifications({
      history: [sampleDonation],
      badges: [],
      pickups: [],
      binLabels: new Map(),
      monthlyGoalKg: 10,
      now,
    });

    expect(items.map((i) => i.id)).toEqual(["donation:10"]);
  });

  it("counts unread notifications and tracks pickup status changes as fresh unread", () => {
    const initial = buildNotifications({
      history: [],
      badges: [],
      pickups: [{ ...samplePickup, status: "pending" }],
      binLabels: new Map(),
      monthlyGoalKg: 10,
      now,
    });
    expect(countUnreadNotifications(initial, [])).toBe(1);
    expect(countUnreadNotifications(initial, ["pickup:4:pending"])).toBe(0);

    const updated = buildNotifications({
      history: [],
      badges: [],
      pickups: [{ ...samplePickup, status: "scheduled" }],
      binLabels: new Map(),
      monthlyGoalKg: 10,
      now,
    });
    expect(countUnreadNotifications(updated, ["pickup:4:pending"])).toBe(1);
  });

  it("merges read IDs uniquely and caps stored length", () => {
    expect(mergeReadNotificationIds(["a", "b"], ["b", "c", "d"], 3)).toEqual(["b", "c", "d"]);
  });
});
