import type { LeaderboardEntry } from "@/schemas/api";
import { splitLeaderboard } from "@/utils/leaderboard";

function donor(id: number, name: string, total_kg: number): LeaderboardEntry {
  return { id, name, total_kg };
}

describe("splitLeaderboard", () => {
  it("handles 0 donors", () => {
    expect(splitLeaderboard([])).toEqual({ podiumOrder: [], rest: [] });
  });

  it("handles 1 donor centered at rank #1", () => {
    const res = splitLeaderboard([donor(10, "Asha", 12)]);
    expect(res.podiumOrder.map((p) => p.rank)).toEqual([1]);
    expect(res.rest).toEqual([]);
  });

  it("handles 2 donors ordered #2 left, #1 right", () => {
    const res = splitLeaderboard([donor(10, "Asha", 12), donor(11, "Vikram", 8)]);
    expect(res.podiumOrder.map((p) => p.rank)).toEqual([2, 1]);
    expect(res.podiumOrder.map((p) => p.entry.name)).toEqual(["Vikram", "Asha"]);
    expect(res.rest).toEqual([]);
  });

  it("orders 3+ donors as #2/#1/#3 on podium and starts list at #4", () => {
    const res = splitLeaderboard([
      donor(1, "One", 50),
      donor(2, "Two", 40),
      donor(3, "Three", 30),
      donor(4, "Four", 20),
      donor(5, "Five", 10),
    ]);
    expect(res.podiumOrder.map((p) => p.rank)).toEqual([2, 1, 3]);
    expect(res.podiumOrder.map((p) => p.entry.name)).toEqual(["Two", "One", "Three"]);
    expect(res.rest.map((r) => [r.rank, r.entry.name])).toEqual([
      [4, "Four"],
      [5, "Five"],
    ]);
  });
});
