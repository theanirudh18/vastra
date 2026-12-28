import { validateDonationInput } from "@/utils/donation";

describe("validateDonationInput", () => {
  it("accepts boundary values matching backend defaults (1-50 items, 0.1-25 kg)", () => {
    expect(validateDonationInput("1", "0.1")).toEqual({ ok: true, items: 1, kg: 0.1 });
    expect(validateDonationInput("50", "25")).toEqual({ ok: true, items: 50, kg: 25 });
    expect(validateDonationInput("4", "2.75")).toEqual({ ok: true, items: 4, kg: 2.75 });
  });

  it("rejects invalid item counts", () => {
    expect(validateDonationInput("", "1").ok).toBe(false);
    expect(validateDonationInput("0", "1").ok).toBe(false);
    expect(validateDonationInput("51", "1").ok).toBe(false);
    expect(validateDonationInput("1.5", "1").ok).toBe(false);
    expect(validateDonationInput("abc", "1").ok).toBe(false);
  });

  it("rejects invalid weights or more than 2 decimal places", () => {
    expect(validateDonationInput("1", "").ok).toBe(false);
    expect(validateDonationInput("1", "0.09").ok).toBe(false);
    expect(validateDonationInput("1", "25.01").ok).toBe(false);
    expect(validateDonationInput("1", "1.234").ok).toBe(false);
    expect(validateDonationInput("1", "-2").ok).toBe(false);
  });
});
