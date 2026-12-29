const profile = (process.env.EAS_BUILD_PROFILE || "").trim().toLowerCase();
const isReleaseLike = profile === "preview" || profile === "production";

if (!isReleaseLike) {
  process.exit(0);
}

const rawUrl = (process.env.EXPO_PUBLIC_API_BASE_URL || "").trim().replace(/\/+$/, "");
const placeholderPatterns = [
  "your-render-service",
  "your-backend",
  "your_api",
  "example.com",
  "replace_with",
];

function fail(message) {
  console.error(`\n[EAS ENV CHECK FAILED] (${profile}): ${message}\n`);
  console.error(
    "Set EXPO_PUBLIC_API_BASE_URL in Expo EAS environment variables for this profile before building.\n"
  );
  process.exit(1);
}

if (!rawUrl) {
  fail("EXPO_PUBLIC_API_BASE_URL is missing.");
}

const lower = rawUrl.toLowerCase();
if (placeholderPatterns.some((pattern) => lower.includes(pattern))) {
  fail(`EXPO_PUBLIC_API_BASE_URL is still a placeholder (${rawUrl}).`);
}

let parsed;
try {
  parsed = new URL(rawUrl);
} catch {
  fail(`EXPO_PUBLIC_API_BASE_URL is not a valid URL (${rawUrl}).`);
}

if (parsed.protocol !== "https:") {
  fail(`EXPO_PUBLIC_API_BASE_URL must use https:// (got ${parsed.protocol}).`);
}

const host = parsed.hostname.toLowerCase();
if (
  host === "localhost" ||
  host === "127.0.0.1" ||
  host.startsWith("192.168.") ||
  host.startsWith("10.")
) {
  fail(`EXPO_PUBLIC_API_BASE_URL cannot point to a local address (${parsed.hostname}).`);
}

console.log(`[EAS ENV CHECK PASSED] (${profile}): EXPO_PUBLIC_API_BASE_URL=${parsed.origin}${parsed.pathname}`);
