import "server-only";
import type { z } from "zod";
import { Prisma } from "../../generated/prisma/client";
import { getDb } from "../db";
import type { Role } from "../auth/roles";
import type { checkInSchema, checkOutSchema, decisionSchema, requestSchema } from "../validators/access";
import { canApproveRequest, canCheckIn, canCheckOut } from "./access-policy";
import { prepareDocuments, registerDocuments, withStoredDocuments } from "./documents";
import { RegistrationError } from "./registration-error";

type Actor = { id: string; sessionId: string; role: Role };
export class AccessError extends RegistrationError {}

const propertySelect = { id: true, ownerId: true, building: true, unitNo: true, status: true, owner: { select: { user: { select: { status: true } } } } } as const;
const pageSize = 30;
const requestSelect = {
  id: true, propertyId: true, agentId: true, requestedById: true, visitorName: true, visitorPhone: true,
  startAt: true, endAt: true, purpose: true, status: true, decisionReason: true, createdAt: true,
  property: { select: { building: true, unitNo: true, status: true } },
  requestedBy: { select: { name: true, role: true } },
  visit: { select: { id: true, checkInAt: true, checkOutAt: true, notes: true, outcome: true } },
} as const;

async function assertActor(tx: Prisma.TransactionClient, actor: Actor, roles: readonly Role[]) {
  const session = await tx.authSession.findFirst({
    where: { id: actor.sessionId, userId: actor.id, revokedAt: null, expiresAt: { gt: new Date() },
      user: { role: { in: [...roles] }, status: "ACTIVE" } },
    select: { id: true },
  });
  if (!session) throw new AccessError("Your session no longer has access. Sign in again.");
}

function transactionError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2034" || error.code === "P2002") throw new AccessError("This record changed. Refresh and try again.");
  }
  throw error;
}

export async function availableRequestProperties(actor: Actor) {
  return getDb().property.findMany({
    where: { status: "ACTIVE", owner: { user: { status: "ACTIVE" } },
      ...(actor.role === "OWNER" ? { ownerId: actor.id } : {}) },
    select: { id: true, building: true, unitNo: true },
    orderBy: [{ building: "asc" }, { unitNo: "asc" }, { id: "asc" }],
  });
}

export async function listAccessRequests(actor: Actor, page: number) {
  const rows = await getDb().accessRequest.findMany({
    where: actor.role === "AGENT" ? { requestedById: actor.id }
      : actor.role === "OWNER" ? { property: { ownerId: actor.id } } : {},
    select: requestSelect, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize, take: pageSize + 1,
  });
  const visible = rows.slice(0, pageSize);
  const documents = actor.role === "STAFF" || actor.role === "SUPER_ADMIN" ? await getDb().document.findMany({
    where: { entityType: "ACCESS_REQUEST", entityId: { in: visible.map((row) => row.id) }, storageKey: { not: null } },
    select: { id: true, entityId: true, originalFileName: true, category: { select: { label: true } } },
  }) : [];
  return { rows: visible.map((row) => ({ ...row, documents: documents.filter((document) => document.entityId === row.id).map((document) => ({ id: document.id, label: document.category.label, fileName: document.originalFileName })) })), hasNext: rows.length > pageSize };
}

export async function listVisits(actor: Actor, page: number) {
  const rows = await getDb().accessRequest.findMany({
    where: { status: { in: ["APPROVED", "CHECKED_IN", "COMPLETED"] },
      ...(actor.role === "SECURITY" ? { status: { in: ["APPROVED", "CHECKED_IN"] } } : {}) },
    select: requestSelect, orderBy: [{ startAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize, take: pageSize + 1,
  });
  return { rows: rows.slice(0, pageSize).map((row) => ({ ...row, documents: [] as { id: string; label: string; fileName: string | null }[] })), hasNext: rows.length > pageSize };
}

export async function ownerVisitTimeline(ownerId: string, propertyId: string, page: number) {
  const rows = await getDb().visit.findMany({
    where: { accessRequest: { propertyId, property: { ownerId } } },
    select: { id: true, checkInAt: true, checkOutAt: true, outcome: true,
      accessRequest: { select: { visitorName: true, requestedBy: { select: { name: true, role: true } } } } },
    orderBy: [{ checkInAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize, take: pageSize + 1,
  });
  return { rows: rows.slice(0, pageSize), hasNext: rows.length > pageSize };
}

export async function createAccessRequest(actor: Actor, fields: z.infer<typeof requestSchema>, form: FormData) {
  const startAt = new Date(fields.startAt);
  const endAt = new Date(fields.endAt);
  if (startAt <= new Date()) throw new AccessError("Choose a future start time.", "startAt");
  const documents = await prepareDocuments(form);
  try {
    return await withStoredDocuments(documents, () => getDb().$transaction(async (tx) => {
      await assertActor(tx, actor, ["AGENT", "OWNER", "SUPER_ADMIN"]);
      const property = await tx.property.findUnique({ where: { id: fields.propertyId }, select: propertySelect });
      if (!property || property.status !== "ACTIVE" || property.owner.user.status !== "ACTIVE") {
        throw new AccessError("Choose an active property.", "propertyId");
      }
      if (actor.role === "OWNER" && property.ownerId !== actor.id) {
        throw new AccessError("Choose one of your properties.", "propertyId");
      }
      if (actor.role === "AGENT") {
        const agent = await tx.agent.findUnique({ where: { userId: actor.id }, select: { userId: true } });
        if (!agent) {
          await tx.agent.create({ data: { userId: actor.id, agency: "", licenseNo: "" } });
          await tx.auditLog.create({ data: { actorId: actor.id, action: "AGENT_PROFILE_CREATED", entityType: "AGENT", entityId: actor.id } });
        }
      }
      const request = await tx.accessRequest.create({ data: {
        propertyId: fields.propertyId, requestedById: actor.id,
        agentId: actor.role === "AGENT" ? actor.id : null, visitorName: fields.visitorName,
        visitorPhone: fields.visitorPhone || null, startAt, endAt, purpose: fields.purpose,
      } });
      await registerDocuments(tx, "ACCESS_REQUEST", request.id, actor.id, documents);
      await tx.auditLog.create({ data: { actorId: actor.id, action: "ACCESS_REQUEST_CREATED", entityType: "ACCESS_REQUEST", entityId: request.id,
        after: { propertyId: request.propertyId, requestedById: request.requestedById, agentId: request.agentId, startAt, endAt, status: request.status } } });
      return request.id;
    }, { isolationLevel: "Serializable" }));
  } catch (error) { transactionError(error); }
}

export async function decideAccessRequest(actor: Actor, fields: z.infer<typeof decisionSchema>) {
  try {
    await getDb().$transaction(async (tx) => {
      await assertActor(tx, actor, ["STAFF", "SUPER_ADMIN"]);
      const request = await tx.accessRequest.findUnique({ where: { id: fields.requestId },
        select: { id: true, status: true, endAt: true, property: { select: { status: true, owner: { select: { user: { select: { status: true } } } } } } } });
      if (!request || request.status !== "PENDING") throw new AccessError("This request is no longer pending.");
      if (fields.decision === "APPROVED" && !canApproveRequest({ endAt: request.endAt,
        propertyActive: request.property.status === "ACTIVE", ownerActive: request.property.owner.user.status === "ACTIVE" }, new Date())) {
        throw new AccessError("This visit window or property is no longer active.");
      }
      const changed = await tx.accessRequest.updateMany({ where: { id: fields.requestId, status: "PENDING" },
        data: { status: fields.decision, decidedBy: actor.id, decisionReason: fields.reason || null } });
      if (!changed.count) throw new AccessError("This request changed. Refresh and try again.");
      await tx.auditLog.create({ data: { actorId: actor.id, action: fields.decision === "APPROVED" ? "ACCESS_REQUEST_APPROVED" : "ACCESS_REQUEST_REJECTED",
        entityType: "ACCESS_REQUEST", entityId: fields.requestId, before: { status: "PENDING" },
        after: { status: fields.decision, decidedBy: actor.id, reason: fields.reason || null } } });
    }, { isolationLevel: "Serializable" });
  } catch (error) { transactionError(error); }
}

export async function checkInVisit(actor: Actor, fields: z.infer<typeof checkInSchema>) {
  try {
    await getDb().$transaction(async (tx) => {
      await assertActor(tx, actor, ["STAFF", "SUPER_ADMIN", "SECURITY"]);
      await tx.$queryRaw`SELECT "id" FROM "AccessRequest" WHERE "id" = ${fields.requestId}::uuid FOR UPDATE`;
      const request = await tx.accessRequest.findUnique({ where: { id: fields.requestId },
        select: { status: true, startAt: true, endAt: true, visit: { select: { id: true } }, property: { select: { status: true, owner: { select: { user: { select: { status: true } } } } } } } });
      const now = new Date();
      if (!request || !canCheckIn({ status: request.status, startAt: request.startAt, endAt: request.endAt,
        hasVisit: Boolean(request.visit), propertyActive: request.property.status === "ACTIVE", ownerActive: request.property.owner.user.status === "ACTIVE" }, now)) {
        throw new AccessError("Check-in requires an approved, unused request inside its visit window.");
      }
      const visit = await tx.visit.create({ data: { accessRequestId: fields.requestId, verifiedBy: actor.id, checkInAt: now, notes: fields.notes || null } });
      await tx.accessRequest.update({ where: { id: fields.requestId }, data: { status: "CHECKED_IN", visitorIdRef: fields.visitorIdRef } });
      await tx.auditLog.createMany({ data: [
        { actorId: actor.id, action: "VISIT_CHECK_IN", entityType: "VISIT", entityId: visit.id, after: { accessRequestId: fields.requestId, checkInAt: now } },
        { actorId: actor.id, action: "ACCESS_REQUEST_CHECKED_IN", entityType: "ACCESS_REQUEST", entityId: fields.requestId, before: { status: "APPROVED" }, after: { status: "CHECKED_IN" } },
      ] });
    }, { isolationLevel: "Serializable" });
  } catch (error) { transactionError(error); }
}

export async function checkOutVisit(actor: Actor, fields: z.infer<typeof checkOutSchema>) {
  try {
    await getDb().$transaction(async (tx) => {
      await assertActor(tx, actor, ["STAFF", "SUPER_ADMIN", "SECURITY"]);
      await tx.$queryRaw`SELECT "id" FROM "AccessRequest" WHERE "id" = ${fields.requestId}::uuid FOR UPDATE`;
      const request = await tx.accessRequest.findUnique({ where: { id: fields.requestId }, select: { status: true, visit: { select: { id: true, checkOutAt: true, notes: true } } } });
      if (!request || !canCheckOut({ status: request.status, hasOpenVisit: Boolean(request.visit && !request.visit.checkOutAt) }) || !request.visit) throw new AccessError("This visit is not checked in.");
      const now = new Date();
      await tx.visit.update({ where: { id: request.visit.id }, data: { checkOutAt: now, outcome: fields.outcome, notes: fields.notes || request.visit.notes } });
      await tx.accessRequest.update({ where: { id: fields.requestId }, data: { status: "COMPLETED" } });
      await tx.auditLog.createMany({ data: [
        { actorId: actor.id, action: "VISIT_CHECK_OUT", entityType: "VISIT", entityId: request.visit.id, before: { checkOutAt: null }, after: { checkOutAt: now, outcome: fields.outcome, notesChanged: Boolean(fields.notes) } },
        { actorId: actor.id, action: "ACCESS_REQUEST_COMPLETED", entityType: "ACCESS_REQUEST", entityId: fields.requestId, before: { status: "CHECKED_IN" }, after: { status: "COMPLETED" } },
      ] });
    }, { isolationLevel: "Serializable" });
  } catch (error) { transactionError(error); }
}
