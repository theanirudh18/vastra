export interface MapAvailabilityInput {
  executionEnvironment?: string | null;
  envOverride?: string | null;
}

const EXPO_GO_EXECUTION_ENV = "storeClient";

/**
 * Decides whether to mount react-native-maps on the Bins screen.
 * - Explicit EXPO_PUBLIC_ENABLE_MAP ("true" / "false") wins.
 * - Otherwise show the native map in Expo Go (storeClient) and fall back to the
 *   list view in standalone APKs/builds so missing Google Maps keys never crash.
 */
export function shouldShowNativeMap({
  executionEnvironment,
  envOverride,
}: MapAvailabilityInput): boolean {
  const normalized = typeof envOverride === "string" ? envOverride.trim().toLowerCase() : "";
  if (normalized === "true") return true;
  if (normalized === "false") return false;
  return executionEnvironment === EXPO_GO_EXECUTION_ENV;
}
