import { beforeEach, expect, it, vi } from "vitest";
import { dashboardRoles, getDashboard } from "./dashboard";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({
  accessRequest: { count: vi.fn(), findMany: vi.fn() },
  property: { count: vi.fn() },
  owner: { count: vi.fn() },
  visit: { count: vi.fn() },
  $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
}));
vi.mock("../db", () => ({ getDb: () => db }));

beforeEach(() => {
  vi.resetAllMocks();
  db.accessRequest.count.mockResolvedValue(0);
  db.property.count.mockResolvedValue(0);
  db.owner.count.mockResolvedValue(0);
  db.visit.count.mockResolvedValue(0);
  db.accessRequest.findMany.mockResolvedValue([]);
});

it("limits the overview to staff and super admins and returns zero counts for an empty day", async () => {
  expect(dashboardRoles).toEqual(["SUPER_ADMIN", "STAFF"]);
  expect(await getDashboard(new Date("2026-12-12T10:00:00Z"))).toMatchObject({
    counts: { pending: 0, properties: 0, owners: 0, checkInsToday: 0 },
    pending: [], arrivals: [], onsite: [],
  });
});

it("matches registry totals and counts check-ins for the Dubai day across New Year", async () => {
  const now = new Date("2026-12-31T20:00:00Z");
  const tomorrow = new Date("2027-01-01T20:00:00Z");
  db.accessRequest.count.mockResolvedValueOnce(9);
  db.property.count.mockResolvedValueOnce(3);
  db.owner.count.mockResolvedValueOnce(2);
  db.visit.count.mockResolvedValueOnce(4);
  const result = await getDashboard(now);
  expect(result.counts).toEqual({ pending: 9, properties: 3, owners: 2, checkInsToday: 4 });
  expect(db.property.count).toHaveBeenCalledWith();
  expect(db.owner.count).toHaveBeenCalledWith({ where: { user: { role: "OWNER" } } });
  expect(db.visit.count).toHaveBeenCalledWith({ where: { checkInAt: { gte: now, lt: tomorrow } } });
  expect(db.accessRequest.count).toHaveBeenCalledWith({ where: { status: "PENDING", endAt: { gt: now } } });
});

it("shows the nearest visits first, including overdue checkouts, without exposing pass or ID data", async () => {
  const now = new Date("2026-12-12T10:00:00Z");
  const entry = {
    id: "visit", visitorName: "Test visitor", property: { building: "Gate", unitNo: "100" },
    startAt: new Date("2026-12-12T08:00:00Z"), endAt: new Date("2026-12-12T09:00:00Z"),
  };
  db.accessRequest.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([entry]);
  const dashboard = await getDashboard(now);
  expect(dashboard.onsite[0].endAt).toBe(entry.endAt.toISOString());
  const queries = db.accessRequest.findMany.mock.calls.map(([query]) => query);
  for (const query of queries) {
    expect(query.take).toBe(5);
    expect(query.select).toEqual({
      id: true, visitorName: true, startAt: true, endAt: true,
      property: { select: { building: true, unitNo: true } },
    });
  }
  expect(queries[0].where).toEqual(db.accessRequest.count.mock.calls[0][0].where);
  expect(queries[1].where).toEqual({
    status: "APPROVED", visit: null, endAt: { gte: now },
    property: { status: "ACTIVE", owner: { user: { status: "ACTIVE" } } },
  });
  expect(queries[1].orderBy[0]).toEqual({ startAt: "asc" });
  expect(queries[2].where).toEqual({ status: "CHECKED_IN", visit: { checkOutAt: null } });
  expect(queries[2].orderBy[0]).toEqual({ endAt: "asc" });
});
