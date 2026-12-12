import "server-only";
import bcrypt from "bcrypt";
import { after } from "next/server";
import { parseReset, resetToken } from "../auth/reset";
import { getDb } from "../db";
import { limitAttempts } from "./auth";
import { createMailer } from "./decision-email";

export async function sendReset(email: string) {
  const mailer = createMailer();
  if (!mailer || (process.env.NODE_ENV === "production" && mailer.app.protocol !== "https:")) return false;
  if (!(await limitAttempts(email, "reset"))) return true;

  after(async () => {
    try {
      const user = await getDb().user.findUnique({ where: { email, status: "ACTIVE" } });
      if (!user) return;
      const link = new URL("/reset-password", mailer.app);
      link.hash = resetToken(user);
      await mailer.transport.sendMail({
        from: mailer.from, to: user.email, subject: "Reset your PropAccess password",
        text: "Choose a new password within 15 minutes:\n\n" + link.href +
          "\n\nIf you didn't request this, you can ignore this email.",
      });
    } catch {
      console.error("Could not deliver password reset email.");
    }
  });
  return true;
}

export async function changePassword(value: FormDataEntryValue | null, password: string) {
  const token = parseReset(value);
  if (!token) return false;
  const db = getDb();
  const user = await db.user.findUnique({ where: { id: token.id, status: "ACTIVE" } });
  if (!user || !token.valid(user)) return false;
  const passwordHash = await bcrypt.hash(password, 12);
  return db.$transaction(async tx => {
    // Compare the signed account version atomically so concurrent submissions cannot both succeed.
    if (!token.valid(user)) return false;
    const changed = await tx.user.updateMany({
      where: { id: user.id, status: "ACTIVE", updatedAt: user.updatedAt, passwordHash: user.passwordHash },
      data: { passwordHash },
    });
    if (!changed.count) return false;
    await tx.authSession.updateMany({
      where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() },
    });
    await tx.auditLog.create({
      data: { action: "AUTH_PASSWORD_RESET", actorId: user.id, entityType: "USER", entityId: user.id },
    });
    return true;
  });
}
