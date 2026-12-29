import type { Bin } from "@/types/bin";
import { countBinsByFilter, getNearestMappableBin, sortBinsByDistance } from "@/utils/bins";

const sampleBins: Bin[] = [
  {
    id: 1,
    bin_code: "BIN01",
    name: "Far Bin",
    type: "men",
    address: "North Road",
    latitude: 13.08,
    longitude: 77.6,
    capacity: 100,
  },
  {
    id: 2,
    bin_code: "BIN02",
    name: "No Coords Bin",
    type: "mixed",
    address: "Unknown",
    latitude: null,
    longitude: null,
    capacity: 50,
  },
  {
    id: 3,
    bin_code: "BIN03",
    name: "Near Bin",
    type: "mixed",
    address: "Main Square",
    latitude: 13.037,
    longitude: 77.601,
    capacity: 80,
  },
];

describe("bins helpers", () => {
  it("counts bins by filter type", () => {
    expect(countBinsByFilter(sampleBins)).toEqual({
      all: 3,
      men: 1,
      women: 0,
      kids: 0,
      mixed: 2,
    });
  });

  it("sorts bins nearest first and places bins without coordinates last", () => {
    const sorted = sortBinsByDistance(sampleBins, { latitude: 13.036, longitude: 77.6 });
    expect(sorted.map((item) => item.bin.bin_code)).toEqual(["BIN03", "BIN01", "BIN02"]);

    const nearest = getNearestMappableBin(sorted);
    expect(nearest?.bin.bin_code).toBe("BIN03");
    expect(nearest?.distanceKm).toBeLessThan(1);
  });

  it("returns null nearest bin when location is unavailable", () => {
    const sorted = sortBinsByDistance(sampleBins, null);
    expect(getNearestMappableBin(sorted)).toBeNull();
    expect(sorted.map((item) => item.bin.bin_code)).toEqual(["BIN01", "BIN02", "BIN03"]);
  });
});
