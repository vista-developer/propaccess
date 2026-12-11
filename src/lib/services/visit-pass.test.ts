import { afterEach, describe, expect, it, vi } from "vitest";
import { checkInSchema } from "../validators/access";
import { matchesVisitPin, visitPin } from "./visit-pass";

const requestId = "00000000-0000-4000-8000-000000000003";
const differentRequest = "00000000-0000-4000-8000-000000000001";

afterEach(() => vi.unstubAllEnvs());

describe("visit PINs", () => {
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
