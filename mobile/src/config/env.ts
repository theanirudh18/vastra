const rawApiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ?? "";

export const REQUEST_TIMEOUT_MS = 10_000;

const PLACEHOLDER_PATTERNS = [
  "your-render-service",
  "your-backend",
  "your_api",
  "example.com",
  "replace_with",
];

export function validateApiBaseUrl(
  rawUrl: string,
  { requireHttps = false }: { requireHttps?: boolean } = {}
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  if (!trimmed) {
    return {
      ok: false,
      error: "Missing EXPO_PUBLIC_API_BASE_URL. Set it in your env or EAS environment variables.",
    };
  }

  const lower = trimmed.toLowerCase();
  if (PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern))) {
    return {
      ok: false,
      error: `EXPO_PUBLIC_API_BASE_URL is still a placeholder (${trimmed}). Set your real deployed HTTPS API URL.`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      error: `EXPO_PUBLIC_API_BASE_URL is not a valid URL (${trimmed}).`,
    };
  }

  if (requireHttps) {
    if (parsed.protocol !== "https:") {
      return {
        ok: false,
        error: `EXPO_PUBLIC_API_BASE_URL must use https:// for EAS preview/production builds (got ${parsed.protocol}).`,
      };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.startsWith("192.168.") ||
      host.startsWith("10.")
    ) {
      return {
        ok: false,
        error: `EXPO_PUBLIC_API_BASE_URL cannot point to a local address (${parsed.hostname}) in EAS preview/production builds.`,
      };
    }
  }

  return { ok: true, url: trimmed };
}

export function getApiBaseUrl(): string {
  const check = validateApiBaseUrl(rawApiBaseUrl, { requireHttps: false });
  if (!check.ok) {
    throw new Error(check.error);
  }
  return check.url;
}
