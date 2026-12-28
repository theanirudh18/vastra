import type { Donation } from "@/schemas/api";
import { getKolkataToday } from "@/utils/pickup";

export const DEFAULT_MONTHLY_GOAL_KG = 10;
export const MONTHLY_GOAL_MIN_KG = 1;
export const MONTHLY_GOAL_MAX_KG = 500;

const kolkataMonthLabelFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  month: "long",
  year: "numeric",
});

export interface MonthlyGoalProgress {
  donatedKg: number;
  goalKg: number;
  ratio: number;
  percent: number;
  remainingKg: number;
  reached: boolean;
}

export function getKolkataYearMonth(date: Date = new Date()): string {
  return getKolkataToday(date).slice(0, 7);
}

export function getKolkataMonthLabel(date: Date = new Date()): string {
  return kolkataMonthLabelFormatter.format(date);
}

export function getCurrentMonthDonatedKg(
  history: readonly Donation[],
  now: Date = new Date()
): number {
  const targetYearMonth = getKolkataYearMonth(now);
  let total = 0;

  for (const donation of history) {
    const date = new Date(donation.created_at);
    if (Number.isNaN(date.getTime())) continue;
    if (getKolkataYearMonth(date) !== targetYearMonth) continue;

    const kg = Number(donation.weight_kg);
    if (Number.isFinite(kg) && kg > 0) {
      total += kg;
    }
  }

  return Number(total.toFixed(2));
}

export function getMonthlyGoalProgress(donatedKg: number, goalKg: number): MonthlyGoalProgress {
  const safeDonated = Math.max(0, Number.isFinite(donatedKg) ? Number(donatedKg.toFixed(2)) : 0);
  const safeGoal =
    Number.isFinite(goalKg) && goalKg >= MONTHLY_GOAL_MIN_KG
      ? Number(goalKg.toFixed(2))
      : DEFAULT_MONTHLY_GOAL_KG;

  const rawRatio = safeGoal > 0 ? safeDonated / safeGoal : 0;
  const ratio = Math.min(1, Math.max(0, rawRatio));
  const percent = Math.min(100, Math.max(0, Math.round(rawRatio * 100)));
  const remainingKg = Math.max(0, Number((safeGoal - safeDonated).toFixed(2)));
  const reached = safeDonated >= safeGoal;

  return {
    donatedKg: safeDonated,
    goalKg: safeGoal,
    ratio,
    percent,
    remainingKg,
    reached,
  };
}

export type MonthlyGoalValidationResult = { ok: true; kg: number } | { ok: false; error: string };

export function validateMonthlyGoalInput(raw: string): MonthlyGoalValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Please enter a monthly goal in kg." };
  }

  const value = Number(trimmed);
  const hasValidDecimals = Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
  if (
    !Number.isFinite(value) ||
    value < MONTHLY_GOAL_MIN_KG ||
    value > MONTHLY_GOAL_MAX_KG ||
    !hasValidDecimals
  ) {
    return {
      ok: false,
      error: `Goal must be between ${MONTHLY_GOAL_MIN_KG} and ${MONTHLY_GOAL_MAX_KG} kg (up to 2 decimal places).`,
    };
  }

  return { ok: true, kg: Number(value.toFixed(2)) };
}
