import { afterEach, describe, expect, it, vi } from "vitest";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { checkInSchema, encodeVisitPass, parseVisitPass, visitLookupSchema } from "../validators/access";
import { matchesVisitPin, visitPin } from "./visit-pass";

const requestId = "00000000-0000-4000-8000-000000000003";
const differentRequest = "00000000-0000-4000-8000-000000000001";

afterEach(() => vi.unstubAllEnvs());

describe("visit PINs", () => {
  it("decodes a generated QR and preserves the same code for manual entry", () => {
    const pin = "09114497";
    const { modules } = QRCode.create(encodeVisitPass(requestId, pin), { errorCorrectionLevel: "M" });
    const scale = 6;
    const width = (modules.size + 8) * scale;
    const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
    for (let y = 0; y < modules.size * scale; y++) {
      for (let x = 0; x < modules.size * scale; x++) {
        if (!modules.get(Math.floor(y / scale), Math.floor(x / scale))) continue;
        const index = ((y + scale * 4) * width + x + scale * 4) * 4;
        pixels.fill(0, index, index + 3);
      }
    }
    const scan = jsQR(pixels, width, width);
    expect(parseVisitPass(scan?.data ?? "")).toEqual({ requestId, pin });
    expect(visitLookupSchema.parse({ pin })).toEqual({ pin });
  });

  it("rejects unrelated QR codes, malformed passes and incomplete manual codes", () => {
    const payload = encodeVisitPass(requestId, "12345678");
    for (const text of ["https://example.com", payload + ":extra", payload.slice(0, -1), payload.replace(requestId, "unknown")]) {
      expect(parseVisitPass(text)).toBeNull();
    }
    expect(visitLookupSchema.safeParse({ pin: "1234567" }).success).toBe(false);
  });

  it("preserves leading zeroes from the request card through check-in validation", () => {
    vi.stubEnv("AUTH_SECRET", "test-phase-5-auth-secret-for-visit-pins");
    const pin = visitPin(requestId);
    expect(pin).toBe("09114497");
    const input = checkInSchema.parse({ requestId, pin, visitorIdRef: "Test reference", notes: "" });
    expect(matchesVisitPin(input.requestId, input.pin)).toBe(true);
    expect(matchesVisitPin(differentRequest, pin)).toBe(false);
    expect(checkInSchema.safeParse({ ...input, pin: pin.slice(1) }).success).toBe(false);
  });
});
