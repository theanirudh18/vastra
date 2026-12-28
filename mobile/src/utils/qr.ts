const BIN_CODE_RE = /^BIN\d{2,}$/i;

export type QrParseResult = { ok: true; binCode: string } | { ok: false; error: string };

const INVALID_QR_MESSAGE = "This isn't a ClothCycle bin QR code. Please scan a bin QR label.";

export function parseBinQrPayload(rawText: string): QrParseResult {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.length > 255) {
    return { ok: false, error: INVALID_QR_MESSAGE };
  }

  let candidate = trimmed;

  // Support both plain bin codes (matching clothcycle-backend/qr/*.png) and {"binCode":"BIN01"}.
  if (trimmed.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (
        parsed &&
        typeof parsed === "object" &&
        "binCode" in parsed &&
        typeof parsed.binCode === "string"
      ) {
        candidate = parsed.binCode.trim();
      } else {
        return { ok: false, error: INVALID_QR_MESSAGE };
      }
    } catch {
      return { ok: false, error: INVALID_QR_MESSAGE };
    }
  }

  if (!BIN_CODE_RE.test(candidate) || candidate.length > 50) {
    return { ok: false, error: INVALID_QR_MESSAGE };
  }

  return { ok: true, binCode: candidate.toUpperCase() };
}
