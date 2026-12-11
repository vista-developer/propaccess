import { createHmac, timingSafeEqual } from "node:crypto";

export function visitPin(requestId: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must contain at least 32 characters.");
  const value = createHmac("sha256", secret).update(`propaccess:visit-pin:v1:${requestId}`).digest().readUIntBE(0, 6);
  return (value % 100_000_000).toString().padStart(8, "0");
}

export function matchesVisitPin(requestId: string, pin: string) {
  if (!/^[0-9]{8}$/.test(pin)) return false;
  return timingSafeEqual(Buffer.from(pin), Buffer.from(visitPin(requestId)));
}
