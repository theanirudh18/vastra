import { parseBinQrPayload } from "@/utils/qr";

describe("parseBinQrPayload", () => {
  it("accepts plain bin codes matching clothcycle-backend/qr/*.png", () => {
    expect(parseBinQrPayload("BIN01")).toEqual({ ok: true, binCode: "BIN01" });
    expect(parseBinQrPayload("BIN02")).toEqual({ ok: true, binCode: "BIN02" });
    expect(parseBinQrPayload("BIN03")).toEqual({ ok: true, binCode: "BIN03" });
    expect(parseBinQrPayload("  bin12  ")).toEqual({ ok: true, binCode: "BIN12" });
  });

  it("accepts JSON payloads containing a valid binCode", () => {
    expect(parseBinQrPayload('{"binCode":"BIN01"}')).toEqual({ ok: true, binCode: "BIN01" });
  });

  it("rejects unrelated QR codes with a clear message", () => {
    const invalid = [
      "",
      "   ",
      "https://example.com",
      "WIFI:T:WPA;S:Home;P:secret;;",
      "hello world",
      '{"url":"https://example.com"}',
      "{not json",
      "BIN1",
      "12345",
      "A".repeat(260),
    ];

    for (const raw of invalid) {
      const result = parseBinQrPayload(raw);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain("ClothCycle bin QR code");
      }
    }
  });
});
