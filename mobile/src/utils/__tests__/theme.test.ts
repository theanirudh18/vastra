import {
  darkColors,
  getThemeColors,
  lightColors,
  resolveThemeScheme,
} from "@/constants/vastraTheme";

describe("theme helpers", () => {
  it("resolves explicit light and dark overrides regardless of system scheme", () => {
    expect(resolveThemeScheme("dark", "light")).toBe("dark");
    expect(resolveThemeScheme("light", "dark")).toBe("light");
  });

  it("follows system scheme when mode is system", () => {
    expect(resolveThemeScheme("system", "dark")).toBe("dark");
    expect(resolveThemeScheme("system", "light")).toBe("light");
    expect(resolveThemeScheme("system", null)).toBe("light");
    expect(resolveThemeScheme("system", undefined)).toBe("light");
  });

  it("returns distinct minimal neutral-and-green light and dark palettes", () => {
    expect(getThemeColors("light")).toBe(lightColors);
    expect(getThemeColors("dark")).toBe(darkColors);
    expect(darkColors.background).toBe("#0C0F0E");
    expect(lightColors.background).toBe("#F7F8F7");
  });
});
