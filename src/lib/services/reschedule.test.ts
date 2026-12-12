import { beforeEach, expect, it, vi } from "vitest";
import { dubaiDateTimeInput } from "../format-date";
import { rescheduleSchema } from "../validators/access";
import { rescheduleAccessRequest } from "./access";

vi.mock("server-only", () => ({}));
const tx = vi.hoisted(() => ({
  authSession: { findFirst: vi.fn() },
  accessRequest: { findFirst: vi.fn(), updateMany: vi.fn() },
  auditLog: { create: vi.fn() },
}));
vi.mock("../db", () => ({
  getDb: () => ({ $transaction: (run: (client: typeof tx) => unknown) => run(tx) }),
}));

const actor = { role: "SUPER_ADMIN", id: "admin", sessionId: "session" } as const;
const fields = {
  requestId: "00000000-0000-4000-8000-000000000003",
  updatedAt: "2026-12-12T10:00:00.000Z",
  startAt: "2099-01-01T00:15:00+04:00", endAt: "2099-01-01T01:15:00+04:00",
};

beforeEach(() => {
  vi.resetAllMocks();
  tx.authSession.findFirst.mockResolvedValue({ id: actor.sessionId });
  tx.accessRequest.updateMany.mockResolvedValue({ count: 1 });
});

it("preserves Dubai wall time across midnight and validates the window and version", () => {
  expect(dubaiDateTimeInput(new Date(fields.startAt).toISOString())).toBe("2099-01-01T00:15");
  expect(rescheduleSchema.safeParse(fields).success).toBe(true);
  expect(rescheduleSchema.safeParse({ ...fields, endAt: fields.startAt }).success).toBe(false);
  expect(rescheduleSchema.safeParse({ ...fields, updatedAt: "" }).success).toBe(false);
});

it.each(["PENDING", "APPROVED"])("updates only the times of a %s request and audits both schedules", async status => {
  const before = { status, startAt: new Date(0), endAt: new Date(1) };
  tx.accessRequest.findFirst.mockResolvedValue(before);
  await rescheduleAccessRequest(actor, fields);
  const data = { startAt: new Date(fields.startAt), endAt: new Date(fields.endAt) };
  expect(tx.accessRequest.updateMany).toHaveBeenCalledWith({
    where: { id: fields.requestId, updatedAt: new Date(fields.updatedAt), status: { in: ["PENDING", "APPROVED"] }, visit: null },
    data,
  });
  expect(tx.auditLog.create).toHaveBeenCalledWith({ data: {
    actorId: actor.id, action: "ACCESS_REQUEST_RESCHEDULED", entityType: "ACCESS_REQUEST",
    entityId: fields.requestId, before, after: { status, ...data },
  } });
});

it("requires an active Super Admin session inside the transaction", async () => {
  tx.authSession.findFirst.mockResolvedValue(null);
  await expect(rescheduleAccessRequest({ ...actor, role: "STAFF" }, fields)).rejects.toThrow("session");
  expect(tx.authSession.findFirst.mock.calls[0][0].where.user).toEqual({ status: "ACTIVE", role: { in: ["SUPER_ADMIN"] } });
  expect(tx.accessRequest.findFirst).not.toHaveBeenCalled();
});

it("rejects stale or used visits and a concurrent check-in without writing an audit entry", async () => {
  tx.accessRequest.findFirst.mockResolvedValueOnce(null);
  await expect(rescheduleAccessRequest(actor, fields)).rejects.toThrow("changed");
  expect(tx.accessRequest.updateMany).not.toHaveBeenCalled();
  tx.accessRequest.findFirst.mockResolvedValue({ status: "APPROVED", startAt: new Date(0), endAt: new Date(1) });
  tx.accessRequest.updateMany.mockResolvedValue({ count: 0 });
  await expect(rescheduleAccessRequest(actor, fields)).rejects.toThrow("changed");
  expect(tx.auditLog.create).not.toHaveBeenCalled();
});

it("prevents backdating a changed start and allows extending a visit that has already opened", async () => {
  tx.accessRequest.findFirst.mockResolvedValue({ status: "APPROVED", startAt: new Date(0), endAt: new Date(fields.startAt) });
  await expect(rescheduleAccessRequest(actor, { ...fields, startAt: new Date(1).toISOString() })).rejects.toThrow("future start");
  await rescheduleAccessRequest(actor, { ...fields, startAt: new Date(0).toISOString() });
  expect(tx.accessRequest.updateMany).toHaveBeenCalledTimes(1);
});
