import "server-only";
import type { Prisma } from "../../generated/prisma/client";
import { getDb } from "../db";

export const welcomeType = "USER_WELCOME";
export const welcomeSelection = {
  where: { type: welcomeType },
  select: { id: true, emailSentAt: true, emailNextAt: true, emailAttempts: true },
  orderBy: { createdAt: "desc" },
  take: 1,
} as const;

type WelcomeJob = Prisma.NotificationGetPayload<{ select: typeof welcomeSelection.select }>;

export function welcomeStatus(job?: WelcomeJob) {
  if (job?.emailSentAt) return "SENT";
  // Allow retry after a queued send or a worker lease has gone stale.
  if (job?.emailNextAt && job.emailNextAt.getTime() > Date.now() - 120_000) return "SENDING";
  return job?.emailAttempts ? "FAILED" : "UNSENT";
}

export async function queueWelcomeEmail(tx: Prisma.TransactionClient, actorId: string, userId: string, existingId?: string) {
  const payload = { actorId };
  const job = existingId
    ? await tx.notification.update({
        where: { id: existingId, userId, type: welcomeType, emailSentAt: null },
        data: { payload }, select: { id: true },
      })
    : await tx.notification.create({ data: { userId, type: welcomeType, payload }, select: { id: true } });
  await tx.$executeRaw`UPDATE "Notification" SET "emailNextAt" = now() WHERE "id" = ${job.id}::uuid`;
  await tx.auditLog.create({
    data: { actorId, action: "EMAIL_NOTIFICATION_QUEUED", entityType: "NOTIFICATION", entityId: job.id,
      after: { type: welcomeType, userId, retry: Boolean(existingId) } },
  });
  return job.id;
}

export async function retryWelcomeEmail(actor: { sessionId: string; id: string }, userId: string) {
  return getDb().$transaction(async tx => {
    const session = await tx.authSession.findFirst({
      where: { id: actor.sessionId, userId: actor.id, revokedAt: null, expiresAt: { gt: new Date() },
        user: { role: "SUPER_ADMIN", status: "ACTIVE" } },
      select: { id: true },
    });
    if (!session) return null;
    const user = await tx.user.findUnique({
      where: { id: userId, status: "ACTIVE" }, select: { notifications: welcomeSelection },
    });
    if (!user) return null;
    const job = user.notifications[0];
    const status = welcomeStatus(job);
    if (status === "SENT" || status === "SENDING") return null;
    return queueWelcomeEmail(tx, actor.id, userId, job?.id);
  }, { isolationLevel: "Serializable" });
}
