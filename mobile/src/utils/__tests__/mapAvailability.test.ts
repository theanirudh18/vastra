import { shouldShowNativeMap } from "@/utils/mapAvailability";

describe("shouldShowNativeMap", () => {
  it("shows the native map in Expo Go when no override is set", () => {
    expect(shouldShowNativeMap({ executionEnvironment: "storeClient", envOverride: "" })).toBe(
      true
    );
    expect(
      shouldShowNativeMap({ executionEnvironment: "storeClient", envOverride: undefined })
    ).toBe(true);
  });

  it("hides the native map in standalone builds when no override is set", () => {
    expect(shouldShowNativeMap({ executionEnvironment: "standalone", envOverride: "" })).toBe(
      false
    );
    expect(shouldShowNativeMap({ executionEnvironment: "bare", envOverride: undefined })).toBe(
      false
    );
  });

  it("respects explicit EXPO_PUBLIC_ENABLE_MAP overrides", () => {
    expect(shouldShowNativeMap({ executionEnvironment: "standalone", envOverride: "true" })).toBe(
      true
    );
    expect(shouldShowNativeMap({ executionEnvironment: "storeClient", envOverride: "false" })).toBe(
      false
    );
    expect(shouldShowNativeMap({ executionEnvironment: "standalone", envOverride: " TRUE " })).toBe(
      true
    );
  });
});
