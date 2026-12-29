import type { Bin, BinType } from "@/types/bin";
import { distanceKm, type Coordinates } from "@/utils/geo";

export type BinFilterOption = "all" | BinType;

export interface BinWithDistance {
  bin: Bin;
  distanceKm: number | null;
}

export function countBinsByFilter(bins: readonly Bin[]): Record<BinFilterOption, number> {
  const counts: Record<BinFilterOption, number> = {
    all: bins.length,
    men: 0,
    women: 0,
    kids: 0,
    mixed: 0,
  };
  for (const bin of bins) {
    counts[bin.type] += 1;
  }
  return counts;
}

export function sortBinsByDistance(
  bins: readonly Bin[],
  userCoords: Coordinates | null
): BinWithDistance[] {
  const enriched: BinWithDistance[] = bins.map((bin) => {
    const dist =
      userCoords && bin.latitude !== null && bin.longitude !== null
        ? distanceKm(userCoords, { latitude: bin.latitude, longitude: bin.longitude })
        : null;
    return { bin, distanceKm: dist };
  });

  if (!userCoords) return enriched;

  return enriched.sort((a, b) => {
    if (a.distanceKm === null && b.distanceKm === null) return a.bin.id - b.bin.id;
    if (a.distanceKm === null) return 1;
    if (b.distanceKm === null) return -1;
    if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
    return a.bin.id - b.bin.id;
  });
}

export function getNearestMappableBin(
  sorted: readonly BinWithDistance[]
):
  | (BinWithDistance & { distanceKm: number; bin: Bin & { latitude: number; longitude: number } })
  | null {
  for (const entry of sorted) {
    if (entry.distanceKm !== null && entry.bin.latitude !== null && entry.bin.longitude !== null) {
      return {
        distanceKm: entry.distanceKm,
        bin: entry.bin as Bin & { latitude: number; longitude: number },
      };
    }
  }
  return null;
}
