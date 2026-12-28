export const DONATION_LIMITS = {
  minItems: 1,
  maxItems: 50,
  minKg: 0.1,
  maxKg: 25,
} as const;

export type DonationValidationResult =
  { ok: true; items: number; kg: number } | { ok: false; error: string };

export function validateDonationInput(itemsRaw: string, kgRaw: string): DonationValidationResult {
  const itemsTrimmed = itemsRaw.trim();
  const kgTrimmed = kgRaw.trim();

  if (!itemsTrimmed) {
    return { ok: false, error: "Please enter the number of items." };
  }
  const items = Number(itemsTrimmed);
  if (
    !Number.isInteger(items) ||
    items < DONATION_LIMITS.minItems ||
    items > DONATION_LIMITS.maxItems
  ) {
    return {
      ok: false,
      error: `Items must be a whole number between ${DONATION_LIMITS.minItems} and ${DONATION_LIMITS.maxItems}.`,
    };
  }

  if (!kgTrimmed) {
    return { ok: false, error: "Please enter the weight in kg." };
  }
  const kg = Number(kgTrimmed);
  const hasValidDecimals = Math.abs(Math.round(kg * 100) - kg * 100) < 1e-6;
  if (
    !Number.isFinite(kg) ||
    kg < DONATION_LIMITS.minKg ||
    kg > DONATION_LIMITS.maxKg ||
    !hasValidDecimals
  ) {
    return {
      ok: false,
      error: `Weight must be between ${DONATION_LIMITS.minKg} and ${DONATION_LIMITS.maxKg} kg (up to 2 decimal places).`,
    };
  }

  return { ok: true, items, kg: Number(kg.toFixed(2)) };
}
