import { expect, it } from "vitest";
import { requestListSchema, requestSchema, visitListSchema } from "../validators/access";
import { requestWhere, visitWhere } from "./request-filters";

it("opens a single request from a review link without bypassing ownership", () => {
  const requestId = crypto.randomUUID();
  const filters = requestListSchema.parse({ requestId });
  expect(requestWhere({ id: "staff", role: "STAFF" }, filters)).toEqual({ id: requestId });
  expect(requestWhere({ id: "owner", role: "OWNER" }, filters)).toEqual({ id: requestId, property: { ownerId: "owner" } });
  expect(requestWhere({ id: "agent", role: "AGENT" }, filters)).toEqual({ id: requestId, requestedById: "agent" });
  expect(requestListSchema.safeParse({ requestId: "invalid" }).success).toBe(false);
});

it("accepts an optional agent company, trims spaces and limits its length", () => {
  const request = {
    propertyId: "00000000-0000-4000-8000-000000000003", visitorName: "Sam", visitorPhone: "+971501234567",
    startAt: "2026-12-15T12:00:00+04:00", endAt: "2026-12-15T13:00:00+04:00", purpose: "Viewing",
  };
  expect(requestSchema.safeParse(request).success).toBe(true);
  expect(requestSchema.safeParse({ ...request, visitorPhone: "" }).success).toBe(false);
  expect(requestSchema.parse({ ...request, agentCompany: "  Example Realty  " }).agentCompany).toBe("Example Realty");
  expect(requestSchema.safeParse({ ...request, agentCompany: "x".repeat(121) }).success).toBe(false);
});

it("keeps visit filters inside the viewer's permitted statuses", () => {
  const guard = { id: "guard", role: "SECURITY" } as const;
  expect(visitListSchema(true).safeParse({ status: "COMPLETED" }).success).toBe(false);
  expect(visitListSchema(false).safeParse({ status: "PENDING" }).success).toBe(false);
  expect(visitListSchema(false).safeParse({ status: "COMPLETED" }).success).toBe(true);
  expect(visitWhere(guard, {}).status).toEqual({ in: ["APPROVED", "CHECKED_IN"] });
  expect(visitWhere(guard, { status: "COMPLETED" }).status).toEqual({ in: [] });
  const where = visitWhere(guard, { status: "CHECKED_IN", q: "gate", building: "Marina" });
  expect(where.status).toEqual({ in: ["CHECKED_IN"] });
  expect(where.OR).toContainEqual({ agentCompany: { contains: "gate", mode: "insensitive" } });
  expect(where.OR).toContainEqual({ property: { building: { contains: "gate", mode: "insensitive" } } });
  expect(where.AND).toEqual([{ property: { building: { contains: "Marina", mode: "insensitive" } } }]);
});

it("rejects invalid statuses and reversed or impossible dates", () => {
  for (const query of [{ status: "OTHER" }, { from: "2026-02-30" }, { from: "2026-12-12", to: "2026-12-01" }]) {
    expect(requestListSchema.safeParse(query).success).toBe(false);
  }
});

it("restricts owner visits to the signed-in owner's properties regardless of requester or query parameters", () => {
  const owner = { role: "OWNER", id: "signed-in-owner" } as const;
  const filters = visitListSchema(false).parse({
    ownerId: "another-owner", q: "Visitor", building: "Marina", from: "2026-12-01", status: "COMPLETED", page: 2,
  });
  const scoped = visitWhere(owner, filters);
  expect(scoped.property).toEqual({ ownerId: owner.id });
  expect(scoped.requestedById).toBeUndefined();
  expect(scoped.status).toEqual({ in: ["COMPLETED"] });
  expect(visitWhere(owner, {})).toEqual({
    property: { ownerId: owner.id }, status: { in: ["APPROVED", "CHECKED_IN", "COMPLETED"] },
  });
});

it("combines filters with ownership and includes the whole Dubai day", () => {
  const filters = requestListSchema.parse({ q: " 100% ", building: "Gate", status: "PENDING", from: "2026-12-12", to: "2026-12-12" });
  const where = requestWhere({ role: "OWNER", id: "owner" }, filters);
  expect(where).toMatchObject({
    property: { ownerId: "owner" }, status: "PENDING",
    startAt: { gte: new Date("2026-12-11T20:00Z"), lt: new Date("2026-12-12T20:00Z") },
  });
  expect(where.OR).toContainEqual({ visitorName: { contains: "100\\%", mode: "insensitive" } });
  expect(where.OR).toContainEqual({ agentCompany: { contains: "100\\%", mode: "insensitive" } });
  expect(requestWhere({ role: "AGENT", id: "agent" }, filters).requestedById).toBe("agent");
});
