import "server-only";
import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";

export function hashAccountPassword(password: string) {
  // For invitation-only accounts, discard the random secret after hashing.
  // The welcome link replaces this hash when the recipient sets a password.
  return bcrypt.hash(password || randomBytes(32).toString("base64url"), 12);
}
