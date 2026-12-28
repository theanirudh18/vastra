import type { Donation } from "@/schemas/api";
import {
  calculateDonationEstimates,
  filterAndGroupDonations,
  getAvailableMonths,
  HISTORY_PREVIEW_LIMIT,
  sortDonationsNewestFirst,
} from "@/utils/history";

function makeDonation(id: number, created_at: string, weight_kg = 1): Donation {
  return {
    id,
    user_id: 1,
    bin_id: 1,
    items: 2,
    weight_kg,
    points_earned: 20,
    created_at,
  };
}

describe("donation history utilities", () => {
  it("sorts newest donations first and extracts unique months", () => {
    const history = [
      makeDonation(1, "2026-10-05T10:00:00.000Z"),
      makeDonation(2, "2026-12-15T10:00:00.000Z"),
      makeDonation(3, "2026-12-01T10:00:00.000Z"),
    ];

    const sorted = sortDonationsNewestFirst(history);
    expect(sorted.map((d) => d.id)).toEqual([2, 3, 1]);
    expect(getAvailableMonths(history)).toEqual(["December 2026", "October 2026"]);
  });

  it("limits All view to latest 10 donations until showAll is true", () => {
    const history = Array.from({ length: 14 }, (_, idx) =>
      makeDonation(idx + 1, `2026-12-${String(idx + 1).padStart(2, "0")}T10:00:00.000Z`)
    );

    const preview = filterAndGroupDonations(history, { selectedMonth: "all", showAll: false });
    expect(preview.totalCount).toBe(14);
    expect(preview.hasMore).toBe(true);
    const previewCount = preview.groups.reduce((sum, g) => sum + g.items.length, 0);
    expect(previewCount).toBe(HISTORY_PREVIEW_LIMIT);
    expect(preview.groups[0].items[0].id).toBe(14);

    const expanded = filterAndGroupDonations(history, { selectedMonth: "all", showAll: true });
    expect(expanded.hasMore).toBe(false);
    const expandedCount = expanded.groups.reduce((sum, g) => sum + g.items.length, 0);
    expect(expandedCount).toBe(14);
  });

  it("filters donations to a single selected month", () => {
    const history = [
      makeDonation(1, "2026-10-05T10:00:00.000Z"),
      makeDonation(2, "2026-12-15T10:00:00.000Z"),
      makeDonation(3, "2026-12-01T10:00:00.000Z"),
    ];

    const oct = filterAndGroupDonations(history, { selectedMonth: "October 2026" });
    expect(oct.hasMore).toBe(false);
    expect(oct.groups).toHaveLength(1);
    expect(oct.groups[0].items.map((d) => d.id)).toEqual([1]);
  });

  it("computes estimated CO2 saved and families helped safely", () => {
    expect(calculateDonationEstimates(5, 2.5)).toEqual({
      estimatedCo2Kg: 50,
      estimatedFamiliesHelped: 2,
    });
    expect(calculateDonationEstimates(1, 0.3)).toEqual({
      estimatedCo2Kg: 6,
      estimatedFamiliesHelped: 0,
    });
    expect(calculateDonationEstimates(-2, Number.NaN)).toEqual({
      estimatedCo2Kg: 0,
      estimatedFamiliesHelped: 0,
    });
  });
});
