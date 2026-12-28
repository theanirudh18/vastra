import type { LeaderboardEntry } from "@/schemas/api";

export interface RankedDonor {
  entry: LeaderboardEntry;
  rank: 1 | 2 | 3 | number;
}

export interface LeaderboardSplit {
  podiumOrder: RankedDonor[];
  rest: RankedDonor[];
}

export function splitLeaderboard(leaders: readonly LeaderboardEntry[]): LeaderboardSplit {
  if (leaders.length === 0) {
    return { podiumOrder: [], rest: [] };
  }

  if (leaders.length === 1) {
    return {
      podiumOrder: [{ entry: leaders[0], rank: 1 }],
      rest: [],
    };
  }

  if (leaders.length === 2) {
    return {
      podiumOrder: [
        { entry: leaders[1], rank: 2 },
        { entry: leaders[0], rank: 1 },
      ],
      rest: [],
    };
  }

  return {
    podiumOrder: [
      { entry: leaders[1], rank: 2 },
      { entry: leaders[0], rank: 1 },
      { entry: leaders[2], rank: 3 },
    ],
    rest: leaders.slice(3).map((entry, idx) => ({ entry, rank: idx + 4 })),
  };
}
