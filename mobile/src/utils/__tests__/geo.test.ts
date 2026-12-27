import { buildGoogleMapsDirectionsUrl, distanceKm, formatDistance } from "@/utils/geo";

describe("geo utilities", () => {
  it("computes approximate distance between two seeded Bengaluru bins", () => {
    const bin01 = { latitude: 13.032639, longitude: 77.592472 };
    const bin02 = { latitude: 13.03725, longitude: 77.599722 };
    const km = distanceKm(bin01, bin02);
    expect(km).toBeGreaterThan(0.8);
    expect(km).toBeLessThan(1.2);
  });

  it("formats short distances in meters and longer distances in km", () => {
    expect(formatDistance(0.42)).toBe("420 m away");
    expect(formatDistance(1.234)).toBe("1.2 km away");
  });

  it("builds a valid encoded Google Maps directions URL", () => {
    expect(buildGoogleMapsDirectionsUrl(13.032639, 77.592472)).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=13.032639%2C77.592472"
    );
  });
});
