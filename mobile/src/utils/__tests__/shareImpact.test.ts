import { getFirstName } from "@/utils/shareImpact";

describe("getFirstName", () => {
  it("extracts only the first name token", () => {
    expect(getFirstName("Anirudh Singh")).toBe("Anirudh");
    expect(getFirstName("  Priya   Sharma  ")).toBe("Priya");
    expect(getFirstName("Aarav")).toBe("Aarav");
  });

  it("falls back to Donor when empty or missing", () => {
    expect(getFirstName("")).toBe("Donor");
    expect(getFirstName("   ")).toBe("Donor");
    expect(getFirstName(null)).toBe("Donor");
    expect(getFirstName(undefined)).toBe("Donor");
  });
});
