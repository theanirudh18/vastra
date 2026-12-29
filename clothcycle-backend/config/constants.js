function parseNumberEnv(name, fallback, { min = -Infinity, integer = false } = {}) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || (integer && !Number.isInteger(value))) {
    throw new Error(`Invalid numeric value for ${name}: ${raw}`);
  }
  return value;
}

export function getScanLimits() {
  const minItems = parseNumberEnv("SCAN_MIN_ITEMS", 1, { min: 1, integer: true });
  const maxItems = parseNumberEnv("SCAN_MAX_ITEMS", 50, { min: minItems, integer: true });
  const minKg = parseNumberEnv("SCAN_MIN_KG", 0.1, { min: 0.01 });
  const maxKg = parseNumberEnv("SCAN_MAX_KG", 25, { min: minKg });
  const cooldownMinutes = parseNumberEnv("SCAN_COOLDOWN_MINUTES", 60, { min: 0 });
  const dailyLimit = parseNumberEnv("SCAN_DAILY_LIMIT", 3, { min: 1, integer: true });

  return {
    minItems,
    maxItems,
    minKg,
    maxKg,
    cooldownMinutes,
    dailyLimit,
  };
}

export function getPickupLimits() {
  const minKg = parseNumberEnv("PICKUP_MIN_KG", 10, { min: 1 });
  const maxKg = parseNumberEnv("PICKUP_MAX_KG", 500, { min: minKg });
  const maxOpen = parseNumberEnv("PICKUP_MAX_OPEN", 3, { min: 1, integer: true });

  return {
    minKg,
    maxKg,
    maxOpen,
  };
}

export function getPasswordResetLimits() {
  const codeTtlMinutes = parseNumberEnv("RESET_CODE_TTL_MINUTES", 10, { min: 1 });
  const maxAttempts = parseNumberEnv("RESET_MAX_ATTEMPTS", 5, { min: 1, integer: true });
  const maxRequestsPerWindow = parseNumberEnv("RESET_MAX_REQUESTS_PER_WINDOW", 3, {
    min: 1,
    integer: true,
  });
  const windowMinutes = parseNumberEnv("RESET_WINDOW_MINUTES", 15, { min: 1 });
  const cooldownSeconds = parseNumberEnv("RESET_COOLDOWN_SECONDS", 60, { min: 0 });
  const ipMaxPerWindow = parseNumberEnv("RESET_IP_MAX_PER_WINDOW", 10, {
    min: 1,
    integer: true,
  });

  return {
    codeTtlMinutes,
    maxAttempts,
    maxRequestsPerWindow,
    windowMinutes,
    cooldownSeconds,
    ipMaxPerWindow,
  };
}

export function getAuthRateLimits() {
  const windowMinutes = parseNumberEnv("AUTH_RATE_WINDOW_MINUTES", 15, { min: 1 });
  const loginIpMax = parseNumberEnv("LOGIN_IP_MAX_PER_WINDOW", 10, { min: 1, integer: true });
  const signupIpMax = parseNumberEnv("SIGNUP_IP_MAX_PER_WINDOW", 5, { min: 1, integer: true });
  const resetSubmitIpMax = parseNumberEnv("RESET_SUBMIT_IP_MAX_PER_WINDOW", 10, {
    min: 1,
    integer: true,
  });
  const passwordChangeIpMax = parseNumberEnv("PASSWORD_CHANGE_IP_MAX_PER_WINDOW", 10, {
    min: 1,
    integer: true,
  });

  return {
    windowMinutes,
    loginIpMax,
    signupIpMax,
    resetSubmitIpMax,
    passwordChangeIpMax,
  };
}

export function getTrustProxySetting() {
  const raw = (process.env.TRUST_PROXY || "").trim();
  if (!raw || raw.toLowerCase() === "false") return false;
  if (raw.toLowerCase() === "true") return true;
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw;
}

export function getDbSslConfig() {
  const sslRaw = (process.env.DB_SSL || "").trim().toLowerCase();
  const sslEnabled = sslRaw === "true" || sslRaw === "1" || sslRaw === "required";
  if (!sslEnabled) return undefined;
  const rejectUnauthorized =
    (process.env.DB_SSL_REJECT_UNAUTHORIZED || "true").trim().toLowerCase() !== "false";
  return { rejectUnauthorized };
}

export function getCorsOrigins() {
  const raw = (process.env.CORS_ORIGINS || "").trim();
  if (raw) {
    return raw
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);
  }
  return [
    "http://localhost:5500",
    "http://localhost:5501",
    "http://localhost:5502",
    "http://127.0.0.1:5500",
    "http://127.0.0.1:5501",
    "http://127.0.0.1:5502",
  ];
}

export const WEIGHT_BADGES = [
  { key: "beginner", name: "Beginner", description: "Donated at least 1 kg of clothes", icon: "🟢", min_kg: 1 },
  { key: "helper", name: "Helper", description: "Donated at least 5 kg of clothes", icon: "🔵", min_kg: 5 },
  { key: "supporter", name: "Supporter", description: "Donated at least 10 kg of clothes", icon: "🟣", min_kg: 10 },
  { key: "hero", name: "Hero", description: "Donated at least 20 kg of clothes", icon: "🟡", min_kg: 20 },
  { key: "legend", name: "Legend", description: "Donated at least 50 kg of clothes", icon: "🔥", min_kg: 50 },
  { key: "super", name: "Super Donor", description: "Donated at least 100 kg of clothes", icon: "👑", min_kg: 100 },
];

export const BADGE_REWARDS = [
  {
    badge_key: "beginner",
    prefix: "BEG",
    brand_name: "Demo Cafe",
    offer_title: "10% off any hot drink",
    description: "Fictional sample reward for reaching the Beginner badge.",
    terms: "Demo, not redeemable.",
  },
  {
    badge_key: "helper",
    prefix: "HLP",
    brand_name: "Sample Threads",
    offer_title: "₹150 off a cotton tote bag",
    description: "Fictional sample reward for reaching the Helper badge.",
    terms: "Demo, not redeemable.",
  },
  {
    badge_key: "supporter",
    prefix: "SUP",
    brand_name: "Demo Juice Bar",
    offer_title: "Free fresh juice with reusable cup",
    description: "Fictional sample reward for reaching the Supporter badge.",
    terms: "Demo, not redeemable.",
  },
  {
    badge_key: "hero",
    prefix: "HRO",
    brand_name: "Example Footwear",
    offer_title: "15% off canvas sneakers",
    description: "Fictional sample reward for reaching the Hero badge.",
    terms: "Demo, not redeemable.",
  },
  {
    badge_key: "legend",
    prefix: "LEG",
    brand_name: "Sample Grocers",
    offer_title: "₹300 off eco home essentials",
    description: "Fictional sample reward for reaching the Legend badge.",
    terms: "Demo, not redeemable.",
  },
  {
    badge_key: "super",
    prefix: "SPR",
    brand_name: "Demo Home Store",
    offer_title: "20% off an organic linen set",
    description: "Fictional sample reward for reaching the Super Donor badge.",
    terms: "Demo, not redeemable.",
  },
];
