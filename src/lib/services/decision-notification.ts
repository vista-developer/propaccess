import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import type { Role } from "../auth/roles";

export const decisionEmailTypes = ["ACCESS_REQUEST_APPROVED", "ACCESS_REQUEST_REJECTED", "NOC_REQUEST_APPROVED", "NOC_REQUEST_REJECTED"] as const;
export const decisionEmailPayload = z.object({ actorId: z.uuid(), requestId: z.uuid() });
export const requestReviewType = "ACCESS_REQUEST_SUBMITTED";
export const reviewerRoles: Role[] = ["SUPER_ADMIN", "STAFF"];

export async function queueRequestReviews(tx: Prisma.TransactionClient, actor: { id: string; role: Role }, requestId: string) {
  if (actor.role !== "OWNER" && actor.role !== "AGENT") return [];
  const reviewers = await tx.user.findMany({
    where: { status: "ACTIVE", role: { in: reviewerRoles } },
    select: { id: true },
  });
  if (!reviewers.length) return [];

  const payload = { actorId: actor.id, requestId };
  const emailNextAt = new Date();
  const jobs = await tx.notification.createManyAndReturn({
    data: reviewers.map(({ id }) => ({ userId: id, type: requestReviewType, payload, emailNextAt })),
    select: { id: true },
  });
  await tx.auditLog.createMany({
    data: jobs.map(({ id }) => ({
      actorId: actor.id, action: "EMAIL_NOTIFICATION_QUEUED", entityType: "NOTIFICATION",
      entityId: id, after: { type: requestReviewType, requestId },
    })),
  });
  return jobs.map(({ id }) => id);
}

export async function queueDecisionEmail(tx: Prisma.TransactionClient, input: {
  actorId: string; requestId: string; userId: string; type: (typeof decisionEmailTypes)[number];
}) {
  const { actorId, requestId, userId, type } = input;
  const { id } = await tx.notification.create({
    data: { userId, type, payload: { actorId, requestId } },
    select: { id: true },
  });
  await tx.$executeRaw`UPDATE "Notification" SET "emailNextAt" = now() WHERE "id" = ${id}::uuid`;
  await tx.auditLog.create({
    data: { actorId, action: "EMAIL_NOTIFICATION_QUEUED", entityType: "NOTIFICATION", entityId: id, after: { type, requestId } },
  });
  return id;
}
