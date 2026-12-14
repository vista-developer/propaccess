import { expect, it, vi } from "vitest";
import { exportRequests } from "./request-export";

const findMany = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("../db", () => ({ getDb: () => ({ accessRequest: { findMany } }) }));

const actor = { id: "admin", role: "SUPER_ADMIN" } as const;

it("exports matches beyond page one as a private Excel workbook", async () => {
  const row = {
    property: { building: "Marina", unitNo: "001" }, requestedBy: { name: "Team" },
    visitorName: "=1+1", visitorPhone: "+971123456789", agentCompany: "Example Realty", purpose: "Inspection", decisionReason: null,
    status: "PENDING", startAt: new Date(), endAt: new Date(), createdAt: new Date(),
  };
  findMany.mockResolvedValueOnce(Array(31).fill(row));
  const response = await exportRequests(actor, { status: "PENDING" });
  expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { status: "PENDING" }, take: 10001 }));
  expect(findMany.mock.lastCall?.[0].select.agentCompany).toBe(true);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("content-disposition")).toContain(".xlsx");
  expect(Buffer.from(await response.arrayBuffer()).subarray(0, 2).toString()).toBe("PK");
});

it("rejects oversized exports instead of truncating", async () => {
  findMany.mockResolvedValueOnce(Array(10001));
  expect((await exportRequests(actor, {})).status).toBe(413);
});

it("limits visits exports to staff and includes actual visit times without private ID references", async () => {
  expect((await exportRequests({ id: "guard", role: "SECURITY" }, {}, "visits")).status).toBe(403);
  expect((await exportRequests({ id: "owner", role: "OWNER" }, {}, "visits")).status).toBe(403);
  findMany.mockResolvedValueOnce([{
    property: { building: "Gate", unitNo: "002" }, requestedBy: { name: "Team" },
    visitorName: "Test", visitorPhone: null, agentCompany: null, purpose: "Inspection", status: "CHECKED_IN",
    startAt: new Date(), endAt: new Date(), visit: { checkInAt: new Date(), checkOutAt: null, outcome: null },
  }]);
  const response = await exportRequests(actor, { status: "CHECKED_IN" }, "visits");
  expect(response.headers.get("content-disposition")).toContain("visits.xlsx");
  const query = findMany.mock.lastCall?.[0];
  expect(query.where).toEqual({ status: { in: ["CHECKED_IN"] } });
  expect(query.select.visit.select).toEqual({ checkInAt: true, checkOutAt: true, outcome: true });
  expect(query.select.agentCompany).toBe(true);
  expect(query.select).not.toHaveProperty("visitorIdRef");
});
