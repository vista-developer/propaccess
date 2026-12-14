import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { listAccessRequests, listVisits } from "./access";
import { visitPin } from "./visit-pass";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({
  accessRequest: { count: vi.fn(), findMany: vi.fn() },
  document: { findMany: vi.fn() },
  property: { findMany: vi.fn() },
  $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
}));
vi.mock("../db", () => ({ getDb: () => db }));

const request = {
  id: crypto.randomUUID(), propertyId: crypto.randomUUID(), requestedById: crypto.randomUUID(),
  status: "APPROVED", visit: null, endAt: new Date("2099-12-15T12:00:00Z"),
};
const actor = { id: crypto.randomUUID(), sessionId: crypto.randomUUID() };

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AUTH_SECRET", "test-only-pass-visibility-secret-32");
  db.accessRequest.findMany.mockResolvedValue([request]);
  db.accessRequest.count.mockResolvedValue(1);
  db.document.findMany.mockResolvedValue([]);
  db.property.findMany.mockResolvedValue([{ id: request.propertyId }]);
});
afterEach(() => vi.unstubAllEnvs());

it.each(["SUPER_ADMIN", "STAFF"] as const)("shows %s the requester's same code for an approved request", async role => {
  const result = await listAccessRequests({ ...actor, role }, 1);
  expect(result.rows[0].passPin).toBe(visitPin(request.id));
  expect(db.property.findMany).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: { in: [request.propertyId] }, status: "ACTIVE", owner: { user: { status: "ACTIVE" } } },
  }));
});

it.each(["OWNER", "AGENT"] as const)("keeps %s passes restricted to the requester", async role => {
  const other = await listAccessRequests({ ...actor, role }, 1);
  expect(other.rows[0]).not.toHaveProperty("passPin");
  const own = await listAccessRequests({ ...actor, role, id: request.requestedById }, 1);
  expect(own.rows[0].passPin).toBe(visitPin(request.id));
});

it("excludes pending, rejected, expired, used and inactive-property passes even for Super Admins", async () => {
  db.accessRequest.findMany.mockResolvedValue([
    { ...request, id: crypto.randomUUID(), status: "PENDING" },
    { ...request, id: crypto.randomUUID(), status: "REJECTED" },
    { ...request, id: crypto.randomUUID(), endAt: new Date(0) },
    { ...request, id: crypto.randomUUID(), visit: { id: crypto.randomUUID() } },
    { ...request, propertyId: crypto.randomUUID() },
  ]);
  const result = await listAccessRequests({ ...actor, role: "SUPER_ADMIN" }, 1);
  expect(result.rows.every(row => !("passPin" in row))).toBe(true);
});

it("keeps pass codes out of security and visit lists", async () => {
  const guard = { ...actor, role: "SECURITY", id: request.requestedById } as const;
  expect((await listAccessRequests(guard, 1)).rows[0]).not.toHaveProperty("passPin");
  expect((await listVisits(guard, 1)).rows[0]).not.toHaveProperty("passPin");
  expect((await listVisits({ ...actor, role: "STAFF" }, 1)).rows[0]).not.toHaveProperty("passPin");
});
