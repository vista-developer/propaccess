import "server-only";
import type { Prisma } from "../../generated/prisma/client";
import { getDb } from "../db";
import { dubaiDay } from "../format-date";

export const dashboardRoles = ["SUPER_ADMIN", "STAFF"] as const;

const select = {
  id: true, visitorName: true, startAt: true, endAt: true,
  property: { select: { building: true, unitNo: true } },
} as const;

type Entry = Prisma.AccessRequestGetPayload<{ select: typeof select }>;

function serialize({ startAt, endAt, ...entry }: Entry) {
  return { ...entry, startAt: startAt.toISOString(), endAt: endAt.toISOString() };
}

export type DashboardEntry = ReturnType<typeof serialize>;

export async function getDashboard(now = new Date()) {
  const db = getDb();
  const midnight = new Date(dubaiDay(now) + "T00:00:00+04:00");
  const tomorrow = new Date(midnight.getTime() + 86_400_000);
  const pending: Prisma.AccessRequestWhereInput = { status: "PENDING", endAt: { gt: now } };
  const arrivals: Prisma.AccessRequestWhereInput = {
    status: "APPROVED", endAt: { gte: now }, visit: null,
    property: { status: "ACTIVE", owner: { user: { status: "ACTIVE" } } },
  };
  const onsite: Prisma.AccessRequestWhereInput = { status: "CHECKED_IN", visit: { checkOutAt: null } };
  const orderBy: Prisma.AccessRequestOrderByWithRelationInput[] = [{ startAt: "asc" }, { id: "asc" }];

  const [pendingCount, properties, owners, checkInsToday, pendingRows, arrivalRows, onsiteRows] = await db.$transaction([
    db.accessRequest.count({ where: pending }),
    db.property.count(),
    db.owner.count({ where: { user: { role: "OWNER" } } }),
    db.visit.count({ where: { checkInAt: { gte: midnight, lt: tomorrow } } }),
    db.accessRequest.findMany({ where: pending, select, orderBy, take: 5 }),
    db.accessRequest.findMany({ where: arrivals, select, orderBy, take: 5 }),
    db.accessRequest.findMany({ where: onsite, select, orderBy: [{ endAt: "asc" }, { id: "asc" }], take: 5 }),
  ], { isolationLevel: "RepeatableRead" });

  return {
    asOf: now.toISOString(),
    counts: { pending: pendingCount, properties, owners, checkInsToday },
    pending: pendingRows.map(serialize),
    arrivals: arrivalRows.map(serialize),
    onsite: onsiteRows.map(serialize),
  };
}
