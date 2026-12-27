import {
  authResponseSchema,
  binSchema,
  binsListSchema,
  profileResponseSchema,
} from "@/schemas/api";

describe("API Zod schemas", () => {
  it("normalizes MySQL DECIMAL string coordinates into finite numbers", () => {
    const parsed = binSchema.parse({
      id: 1,
      bin_code: "BIN01",
      name: "AIT Campus",
      type: "mixed",
      address: "AGS Colony",
      latitude: "13.032639",
      longitude: "77.592472",
      capacity: "20",
    });

    expect(parsed.latitude).toBeCloseTo(13.032639, 6);
    expect(parsed.longitude).toBeCloseTo(77.592472, 6);
    expect(parsed.capacity).toBe(20);
    expect(parsed.type).toBe("mixed");
  });

  it("nulls out invalid or out-of-range coordinates and falls back unknown type to mixed", () => {
    const parsed = binSchema.parse({
      id: 2,
      bin_code: "BIN99",
      name: "Bad Coords Bin",
      type: "shoes",
      address: null,
      latitude: "999.0",
      longitude: "not-a-number",
      capacity: null,
    });

    expect(parsed.latitude).toBeNull();
    expect(parsed.longitude).toBeNull();
    expect(parsed.type).toBe("mixed");
    expect(parsed.address).toBe("Address not listed");
    expect(parsed.capacity).toBe(0);
  });

  it("rejects malformed bin list payloads", () => {
    const result = binsListSchema.safeParse([{ id: 1 }]);
    expect(result.success).toBe(false);
  });

  it("validates auth and profile responses", () => {
    const auth = authResponseSchema.safeParse({
      success: true,
      token: "jwt-token",
      user: { id: 7, name: "Alice", email: "alice@example.com", points: 10, donations: 1 },
    });
    expect(auth.success).toBe(true);

    const profile = profileResponseSchema.safeParse({
      success: true,
      profile: { id: 7, name: "Alice", email: "alice@example.com", points: 10, donations: 1 },
      totalKg: 1.5,
      familiesHelped: 0,
      history: [],
      badges: [
        {
          id: 1,
          key: "beginner",
          name: "Beginner",
          description: "Donated 1 kg",
          icon: "🟢",
          min_kg: "1.00",
          earned: true,
          earned_at: "2026-12-27T00:00:00.000Z",
        },
      ],
    });
    expect(profile.success).toBe(true);
    if (profile.success) {
      expect(profile.data.badges[0].min_kg).toBe(1);
    }
  });
});
