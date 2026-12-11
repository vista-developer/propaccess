import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { z } from "zod";

export const decisionEmailTypes = ["ACCESS_REQUEST_APPROVED", "ACCESS_REQUEST_REJECTED", "NOC_REQUEST_APPROVED", "NOC_REQUEST_REJECTED"] as const;
export const decisionEmailPayload = z.object({ actorId: z.uuid(), requestId: z.uuid() });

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
