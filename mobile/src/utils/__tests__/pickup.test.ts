import {
  getKolkataDateChipOptions,
  getKolkataToday,
  isTodayOrFutureInKolkata,
  isValidIsoDate,
  validatePickupInput,
} from "@/utils/pickup";

describe("pickup utilities (Asia/Kolkata dates)", () => {
  it("computes Asia/Kolkata date correctly around UTC midnight", () => {
    // 2026-12-27 18:29:59 UTC == 2026-12-27 23:59:59 IST
    const beforeIstMidnight = new Date("2026-12-27T18:29:59.000Z");
    expect(getKolkataToday(beforeIstMidnight)).toBe("2026-12-27");

    // 2026-12-27 18:30:00 UTC == 2026-12-28 00:00:00 IST (still Dec 27 in UTC!)
    const afterIstMidnight = new Date("2026-12-27T18:30:00.000Z");
    expect(getKolkataToday(afterIstMidnight)).toBe("2026-12-28");
    expect(isTodayOrFutureInKolkata("2026-12-27", afterIstMidnight)).toBe(false);
    expect(isTodayOrFutureInKolkata("2026-12-28", afterIstMidnight)).toBe(true);
  });

  it("validates real calendar ISO dates", () => {
    expect(isValidIsoDate("2026-12-28")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("28-12-2026")).toBe(false);
  });

  it("generates Today/Tomorrow/+2/+3 date chips using Asia/Kolkata midnight and year rollover", () => {
    // 2026-12-30 18:30:00 UTC == 2026-12-31 00:00:00 IST
    const istNewYearEve = new Date("2026-12-30T18:30:00.000Z");
    expect(getKolkataDateChipOptions(istNewYearEve)).toEqual([
      { label: "Today", dateStr: "2026-12-31" },
      { label: "Tomorrow", dateStr: "2027-01-01" },
      { label: "+2 days", dateStr: "2027-01-02" },
      { label: "+3 days", dateStr: "2027-01-03" },
    ]);
  });

  it("validates pickup fields and respects minKg/maxKg", () => {
    const now = new Date("2026-12-28T09:00:00.000Z");
    const ok = validatePickupInput(
      {
        address: "12 MG Road, Bengaluru",
        phone: "+91 98765 43210",
        estimatedKgRaw: "12.5",
        preferredDate: "2026-12-29",
        notes: "Ring bell",
      },
      { minKg: 10, maxKg: 500 },
      now
    );
    expect(ok).toEqual({
      ok: true,
      address: "12 MG Road, Bengaluru",
      phone: "+91 98765 43210",
      estimatedKg: 12.5,
      preferredDate: "2026-12-29",
      notes: "Ring bell",
    });

    expect(
      validatePickupInput(
        {
          address: "12 MG Road",
          phone: "9876543210",
          estimatedKgRaw: "9.99",
          preferredDate: "2026-12-29",
          notes: "",
        },
        { minKg: 10, maxKg: 500 },
        now
      ).ok
    ).toBe(false);

    expect(
      validatePickupInput(
        {
          address: "12 MG Road",
          phone: "123",
          estimatedKgRaw: "15",
          preferredDate: "2026-12-29",
          notes: "",
        },
        { minKg: 10, maxKg: 500 },
        now
      ).ok
    ).toBe(false);
  });
});
