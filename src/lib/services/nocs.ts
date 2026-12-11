import "server-only";
import type { z } from "zod";
import { Prisma } from "../../generated/prisma/client";
import { getDb } from "../db";
import type { Role } from "../auth/roles";
import type { nocQuerySchema, nocReviewSchema, nocSubmissionSchema } from "../validators/noc";
import { attachedDocumentsByEntity, documentCategories, prepareDocuments, registerDocuments, withStoredDocuments } from "./documents";
import { queueDecisionEmail } from "./decision-notification";
import { RegistrationError } from "./registration-error";

type Actor = { id: string; sessionId: string; role: Role };
export const nocReviewRoles = ["STAFF", "SUPER_ADMIN"] as const;
const pageSize = 30;

export async function listNocs(actor: Actor, { page, status }: z.infer<typeof nocQuerySchema>) {
  const rows = await getDb().nocRequest.findMany({
    where: { status, ...(actor.role === "OWNER" ? { ownerId: actor.id } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize + 1,
    select: {
      id: true, type: true, details: true, status: true, createdAt: true, reviewNotes: true,
      property: { select: { building: true, unitNo: true } },
      owner: { select: { user: { select: { name: true } } } },
    },
  });
  const visible = rows.slice(0, pageSize);
  const documents = await attachedDocumentsByEntity("NOC_REQUEST", visible.map((row) => row.id));
  return {
    rows: visible.map((row) => ({ ...row, documents: (documents.get(row.id) ?? []).filter((document) => document.downloadable) })),
    hasNext: rows.length > pageSize,
  };
}

export async function nocFormOptions(ownerId: string) {
  const [properties, categories] = await Promise.all([
    getDb().property.findMany({
      where: { ownerId, status: "ACTIVE" },
      orderBy: [{ building: "asc" }, { unitNo: "asc" }, { id: "asc" }],
      select: { id: true, building: true, unitNo: true },
    }),
    documentCategories("NOC_REQUEST"),
  ]);
  return { properties, categories };
}

async function assertSession(tx: Prisma.TransactionClient, actor: Actor, roles: readonly Role[]) {
  const session = await tx.authSession.findFirst({
    where: {
      id: actor.sessionId, userId: actor.id, revokedAt: null, expiresAt: { gt: new Date() },
      user: { role: { in: [...roles] }, status: "ACTIVE" },
    },
    select: { id: true },
  });
  if (!session) throw new RegistrationError("Your session no longer has access. Sign in again.");
}

export async function submitNoc(actor: Actor, fields: z.infer<typeof nocSubmissionSchema>, form: FormData) {
  const documents = await prepareDocuments(form);
  await withStoredDocuments(documents, () => getDb().$transaction(async (tx) => {
    await assertSession(tx, actor, ["OWNER"]);
    const property = await tx.property.findUnique({
      where: { id: fields.propertyId, ownerId: actor.id, status: "ACTIVE" }, select: { id: true },
    });
    if (!property) throw new RegistrationError("Choose one of your active properties.", "propertyId");
    const request = await tx.nocRequest.create({ data: { ...fields, ownerId: actor.id }, select: { id: true } });
    await registerDocuments(tx, "NOC_REQUEST", request.id, actor.id, documents);
    await tx.auditLog.create({
      data: {
        actorId: actor.id, action: "NOC_REQUEST_SUBMITTED", entityType: "NOC_REQUEST", entityId: request.id,
        after: { status: "PENDING", propertyId: property.id },
      },
    });
  }, { isolationLevel: "Serializable" }));
}

export async function reviewNoc(actor: Actor, { id, decision, notes }: z.infer<typeof nocReviewSchema>) {
  return getDb().$transaction(async (tx) => {
    await assertSession(tx, actor, nocReviewRoles);
    const request = await tx.nocRequest.findUnique({
      where: { id },
      select: { status: true, ownerId: true, property: { select: { ownerId: true, status: true } } },
    });
    if (!request || request.status !== "PENDING") throw new RegistrationError("This NOC request is no longer pending.");
    if (decision === "APPROVED" && (request.property.status !== "ACTIVE" || request.property.ownerId !== request.ownerId)) {
      throw new RegistrationError("This property is no longer active or assigned to the requester.");
    }
    const result = await tx.nocRequest.updateMany({
      where: { id, status: "PENDING" },
      data: { status: decision, reviewedBy: actor.id, reviewNotes: notes || null },
    });
    if (!result.count) throw new RegistrationError("This NOC request has already been reviewed.");
    const type = decision === "APPROVED" ? "NOC_REQUEST_APPROVED" : "NOC_REQUEST_REJECTED";
    await tx.auditLog.create({
      data: {
        actorId: actor.id, action: type,
        entityType: "NOC_REQUEST", entityId: id, before: { status: "PENDING" }, after: { status: decision },
      },
    });
    return queueDecisionEmail(tx, { actorId: actor.id, requestId: id, userId: request.ownerId, type });
  }, { isolationLevel: "Serializable" });
}
