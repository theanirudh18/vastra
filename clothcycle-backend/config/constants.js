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

export const WEIGHT_BADGES = [
  { key: "beginner", name: "Beginner", description: "Donated at least 1 kg of clothes", icon: "🟢", min_kg: 1 },
  { key: "helper", name: "Helper", description: "Donated at least 5 kg of clothes", icon: "🔵", min_kg: 5 },
  { key: "supporter", name: "Supporter", description: "Donated at least 10 kg of clothes", icon: "🟣", min_kg: 10 },
  { key: "hero", name: "Hero", description: "Donated at least 20 kg of clothes", icon: "🟡", min_kg: 20 },
  { key: "legend", name: "Legend", description: "Donated at least 50 kg of clothes", icon: "🔥", min_kg: 50 },
  { key: "super", name: "Super Donor", description: "Donated at least 100 kg of clothes", icon: "👑", min_kg: 100 },
];
