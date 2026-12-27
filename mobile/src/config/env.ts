const rawApiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ?? "";

export const REQUEST_TIMEOUT_MS = 10_000;

export function getApiBaseUrl(): string {
  if (!rawApiBaseUrl) {
    throw new Error(
      "Missing EXPO_PUBLIC_API_BASE_URL. Set it in mobile/.env and restart Expo with --clear."
    );
  }
  return rawApiBaseUrl.replace(/\/+$/, "");
}
