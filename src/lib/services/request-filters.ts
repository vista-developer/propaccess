import type { Prisma } from "../../generated/prisma/client";
import type { Role } from "../auth/roles";
import { visitStatuses, type RequestFilters } from "../validators/access";

function contains(value: string) {
  return { contains: value.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
}

export function requestWhere(actor: { role: Role; id: string }, filters: RequestFilters): Prisma.AccessRequestWhereInput {
  const { q, building, status, from, to } = filters;
  const where: Prisma.AccessRequestWhereInput = {};
  if (filters.requestId) where.id = filters.requestId;
  if (actor.role === "AGENT") where.requestedById = actor.id;
  if (actor.role === "OWNER") where.property = { ownerId: actor.id };
  if (status) where.status = status;
  if (building) where.AND = [{ property: { building: contains(building) } }];
  if (from || to) {
    where.startAt = {
      ...(from && { gte: new Date(from + "T00:00:00+04:00") }),
      ...(to && { lt: new Date(Date.parse(to + "T00:00:00+04:00") + 86400000) }),
    };
  }
  if (q) {
    const text = contains(q);
    where.OR = [
      { visitorName: text }, { visitorPhone: text }, { agentCompany: text }, { purpose: text },
      { requestedBy: { name: text } }, { property: { building: text } }, { property: { unitNo: text } },
    ];
  }
  return where;
}

export function visitWhere(actor: { role: Role; id: string }, filters: RequestFilters): Prisma.AccessRequestWhereInput {
  const allowed = visitStatuses(actor.role === "SECURITY");
  return {
    ...requestWhere(actor, filters),
    status: { in: allowed.filter(status => !filters.status || status === filters.status) },
  };
}
