import "server-only";
import { workbookResponse } from "./workbook";
import type { Role } from "../auth/roles";
import { getDb } from "../db";
import { formatDateTime } from "../format-date";
import { requestStatusLabels, type RequestFilters } from "../validators/access";
import { requestWhere, visitWhere } from "./request-filters";

export async function exportRequests(actor: { id: string; role: Role }, filters: RequestFilters, type: "requests" | "visits" = "requests") {
  if (actor.role !== "STAFF" && actor.role !== "SUPER_ADMIN") {
    return Response.json({ error: "Access denied." }, { status: 403 });
  }
  const visits = type === "visits";
  const rows = await getDb().accessRequest.findMany({
    where: visits ? visitWhere(actor, filters) : requestWhere(actor, filters),
    orderBy: [visits ? { startAt: "desc" } : { createdAt: "desc" }, { id: "desc" }],
    take: 10001,
    select: {
      property: { select: { building: true, unitNo: true } },
      requestedBy: { select: { name: true } },
      visitorName: true, visitorPhone: true, agentCompany: true, status: true, startAt: true, endAt: true,
      purpose: true, decisionReason: true, createdAt: true,
      visit: visits && { select: { checkInAt: true, checkOutAt: true, outcome: true } },
    },
  });
  if (rows.length > 10000) return Response.json({ error: "Narrow the filters." }, { status: 413 });
  const headers = ["Building", "Unit", "Status", "Agent Name", "Agent Phone", "Agent Company", "Requested by",
    "Visit start", "Visit end", "Purpose",
    ...(visits ? ["Check-in", "Check-out", "Outcome"] : ["Decision reason", "Created"])];
  return workbookResponse(visits ? "Visits" : "Access requests", visits ? "visits" : "access-requests", headers,
    [28, 14, 18, 28, 20, 30, 28, 30, 30, 45, ...(visits ? [30, 30, 45] : [45, 30])],
    rows.map(row => [
      row.property.building, row.property.unitNo, requestStatusLabels[row.status], row.visitorName,
      row.visitorPhone, row.agentCompany, row.requestedBy.name, formatDateTime(row.startAt), formatDateTime(row.endAt),
      row.purpose, ...(visits ? [
        row.visit ? formatDateTime(row.visit.checkInAt) : null,
        row.visit?.checkOutAt ? formatDateTime(row.visit.checkOutAt) : null,
        row.visit?.outcome ?? null,
      ] : [row.decisionReason, formatDateTime(row.createdAt)]),
    ]));
}
