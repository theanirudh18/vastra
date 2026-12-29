const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_RE = /^[+\d][\d\s()-]{6,29}$/;

export interface PickupValidationLimits {
  minKg: number;
  maxKg: number;
}

export const DEFAULT_PICKUP_LIMITS: PickupValidationLimits = {
  minKg: 10,
  maxKg: 500,
};

const kolkataFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function getKolkataToday(now: Date = new Date()): string {
  const parts = kolkataFormatter.formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export interface PickupDateChipOption {
  label: string;
  dateStr: string;
}

export function getKolkataDateChipOptions(now: Date = new Date()): PickupDateChipOption[] {
  const baseIso = getKolkataToday(now);
  const [y, m, d] = baseIso.split("-").map(Number);
  const labels = ["Today", "Tomorrow", "+2 days", "+3 days"];

  return labels.map((label, offset) => {
    const dt = new Date(Date.UTC(y, m - 1, d + offset));
    const yr = dt.getUTCFullYear();
    const mo = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const da = String(dt.getUTCDate()).padStart(2, "0");
    return {
      label,
      dateStr: `${yr}-${mo}-${da}`,
    };
  });
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

export function isTodayOrFutureInKolkata(dateStr: string, now: Date = new Date()): boolean {
  if (!isValidIsoDate(dateStr)) return false;
  return dateStr >= getKolkataToday(now);
}

export type PickupValidationResult =
  | {
      ok: true;
      address: string;
      phone: string;
      estimatedKg: number;
      preferredDate: string;
      notes: string;
    }
  | { ok: false; error: string };

export function validatePickupInput(
  input: {
    address: string;
    phone: string;
    estimatedKgRaw: string;
    preferredDate: string;
    notes: string;
  },
  limits: PickupValidationLimits = DEFAULT_PICKUP_LIMITS,
  now: Date = new Date()
): PickupValidationResult {
  const address = input.address.trim();
  const phone = input.phone.trim();
  const preferredDate = input.preferredDate.trim();
  const notes = input.notes.trim();
  const kgTrimmed = input.estimatedKgRaw.trim();

  if (!address || address.length > 255) {
    return { ok: false, error: "Address is required (max 255 characters)." };
  }

  const digitCount = phone.replace(/\D/g, "").length;
  if (!PHONE_RE.test(phone) || digitCount < 7 || digitCount > 20 || phone.length > 30) {
    return { ok: false, error: "Please enter a valid phone number (7–20 digits)." };
  }

  if (!kgTrimmed) {
    return { ok: false, error: "Please enter the estimated weight in kg." };
  }
  const kg = Number(kgTrimmed);
  const hasValidDecimals = Math.abs(Math.round(kg * 100) - kg * 100) < 1e-6;
  if (!Number.isFinite(kg) || kg < limits.minKg || kg > limits.maxKg || !hasValidDecimals) {
    return {
      ok: false,
      error: `Estimated weight must be between ${limits.minKg} and ${limits.maxKg} kg (up to 2 decimal places).`,
    };
  }

  if (!isValidIsoDate(preferredDate)) {
    return { ok: false, error: "Preferred date must be in YYYY-MM-DD format." };
  }

  if (!isTodayOrFutureInKolkata(preferredDate, now)) {
    return {
      ok: false,
      error: `Preferred date must be today (${getKolkataToday(now)} IST) or a future date.`,
    };
  }

  if (notes.length > 500) {
    return { ok: false, error: "Notes must be 500 characters or fewer." };
  }

  return {
    ok: true,
    address,
    phone,
    estimatedKg: Number(kg.toFixed(2)),
    preferredDate,
    notes,
  };
}
