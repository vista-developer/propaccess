import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { authKey } from "./tokens";

type Account = { id: string; email: string; passwordHash: string; updatedAt: Date };

function signature(user: Account, expires: number) {
  return createHmac("sha256", authKey())
    .update(JSON.stringify(["password-reset", user.id, user.email, user.passwordHash, user.updatedAt, expires]))
    .digest("hex");
}

export const invitationHours = 48;

export function resetToken(user: Account, purpose: "reset" | "welcome" = "reset") {
  const expires = Date.now() + (purpose === "welcome" ? invitationHours * 3_600_000 : 900_000);
  return [user.id, expires, signature(user, expires)].join(".");
}

const parts = z.tuple([z.uuid(), z.string().regex(/^[0-9]{13}$/), z.string().regex(/^[a-f0-9]{64}$/)]);

export function parseReset(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || value.length > 120) return null;
  const result = parts.safeParse(value.split("."));
  if (!result.success) return null;
  const [id, timestamp, mac] = result.data;
  const expires = Number(timestamp);
  return {
    id,
    valid: (user: Account) => user.id === id && expires > Date.now() &&
      timingSafeEqual(Buffer.from(mac), Buffer.from(signature(user, expires))),
  };
}
