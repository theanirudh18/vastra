import type { Donation } from "@/schemas/api";
import {
  getCurrentMonthDonatedKg,
  getKolkataMonthLabel,
  getKolkataYearMonth,
  getMonthlyGoalProgress,
  validateMonthlyGoalInput,
} from "@/utils/monthlyGoal";

function makeDonation(id: number, weightKg: number, createdAt: string): Donation {
  return {
    id,
    user_id: 1,
    bin_id: 1,
    items: 1,
    weight_kg: weightKg,
    points_earned: 10,
    created_at: createdAt,
  };
}

describe("monthlyGoal utilities (Asia/Kolkata boundaries)", () => {
  it("computes Asia/Kolkata year-month accurately across UTC month-end midnight", () => {
    // 2026-11-30 18:29:59 UTC == 2026-11-30 23:59:59 IST
    const lastSecNovIst = new Date("2026-11-30T18:29:59.000Z");
    expect(getKolkataYearMonth(lastSecNovIst)).toBe("2026-11");
    expect(getKolkataMonthLabel(lastSecNovIst)).toBe("November 2026");

    // 2026-11-30 18:30:00 UTC == 2026-12-01 00:00:00 IST (still Nov 30 in UTC!)
    const firstSecDecIst = new Date("2026-11-30T18:30:00.000Z");
    expect(getKolkataYearMonth(firstSecDecIst)).toBe("2026-12");
    expect(getKolkataMonthLabel(firstSecDecIst)).toBe("December 2026");

    // Year rollover: 2026-12-31 18:30:00 UTC == 2027-01-01 00:00:00 IST
    const firstSecJanIst = new Date("2026-12-31T18:30:00.000Z");
    expect(getKolkataYearMonth(firstSecJanIst)).toBe("2027-01");
  });

  it("sums only donations in the current Asia/Kolkata month", () => {
    const now = new Date("2026-12-15T10:00:00.000Z");
    const history: Donation[] = [
      // Nov 30 23:59:59 IST -> excluded
      makeDonation(1, 5, "2026-11-30T18:29:59.000Z"),
      // Dec 1 00:00:00 IST -> included
      makeDonation(2, 2.35, "2026-11-30T18:30:00.000Z"),
      // Dec 31 23:59:59 IST -> included
      makeDonation(3, 1.4, "2026-12-31T18:29:59.000Z"),
      // Jan 1 00:00:00 IST -> excluded
      makeDonation(4, 9, "2026-12-31T18:30:00.000Z"),
      // Invalid date -> ignored
      makeDonation(5, 4, "not-a-date"),
    ];

    expect(getCurrentMonthDonatedKg(history, now)).toBe(3.75);
  });

  it("computes progress, remaining kg, and reached state", () => {
    expect(getMonthlyGoalProgress(0, 10)).toEqual({
      donatedKg: 0,
      goalKg: 10,
      ratio: 0,
      percent: 0,
      remainingKg: 10,
      reached: false,
    });

    expect(getMonthlyGoalProgress(2.5, 10)).toEqual({
      donatedKg: 2.5,
      goalKg: 10,
      ratio: 0.25,
      percent: 25,
      remainingKg: 7.5,
      reached: false,
    });

    expect(getMonthlyGoalProgress(14, 10)).toEqual({
      donatedKg: 14,
      goalKg: 10,
      ratio: 1,
      percent: 100,
      remainingKg: 0,
      reached: true,
    });
  });

  it("validates monthly goal input within 1-500 kg and 2 decimal places", () => {
    expect(validateMonthlyGoalInput("10")).toEqual({ ok: true, kg: 10 });
    expect(validateMonthlyGoalInput(" 12.75 ")).toEqual({ ok: true, kg: 12.75 });
    expect(validateMonthlyGoalInput("").ok).toBe(false);
    expect(validateMonthlyGoalInput("0.5").ok).toBe(false);
    expect(validateMonthlyGoalInput("501").ok).toBe(false);
    expect(validateMonthlyGoalInput("10.123").ok).toBe(false);
    expect(validateMonthlyGoalInput("abc").ok).toBe(false);
  });
});
