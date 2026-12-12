import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { checkInVisit } from "./access";
import { visitPin } from "./visit-pass";

vi.mock("server-only", () => ({}));
const tx = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  authSession: { findFirst: vi.fn() },
  auditLog: { count: vi.fn(), create: vi.fn(), createMany: vi.fn() },
  accessRequest: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  visit: { create: vi.fn() },
}));
vi.mock("../db", () => ({
  getDb: () => ({ $transaction: (run: (client: typeof tx) => unknown) => run(tx) }),
}));

const actor = { role: "SECURITY", id: "guard", sessionId: "session" } as const;
const id = "00000000-0000-4000-8000-000000000003";
const other = "00000000-0000-4000-8000-000000000001";

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AUTH_SECRET", "test-phase-5-auth-secret-for-visit-pins");
  tx.authSession.findFirst.mockResolvedValue({ id: actor.sessionId });
  tx.auditLog.count.mockResolvedValue(0);
  tx.accessRequest.findUnique.mockResolvedValue({
    visitorName: "Visitor", status: "APPROVED", visit: null,
    startAt: new Date(Date.now() + 15 * 60_000), endAt: new Date(Date.now() + 45 * 60_000),
    property: { status: "ACTIVE", owner: { user: { status: "ACTIVE" } } },
  });
  tx.visit.create.mockResolvedValue({ id: "visit" });
});

afterEach(() => vi.unstubAllEnvs());

it("checks in by manual code across pages and records both audit entries", async () => {
  tx.accessRequest.findMany.mockResolvedValue([...Array(30).fill({ id: other }), { id }]);
  expect(await checkInVisit(actor, { pin: visitPin(id) })).toEqual({ visitorName: "Visitor" });
  expect(tx.accessRequest.findMany).toHaveBeenCalledWith({
    where: {
      status: "APPROVED", visit: null, startAt: { lte: expect.any(Date) }, endAt: { gte: expect.any(Date) },
      property: { status: "ACTIVE", owner: { user: { status: "ACTIVE" } } },
    },
    select: { id: true },
  });
  expect(tx.accessRequest.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id } }));
  const { startAt, endAt } = tx.accessRequest.findMany.mock.calls[0][0].where;
  expect(startAt.lte.getTime() - endAt.gte.getTime()).toBe(30 * 60_000);
  expect(tx.$queryRaw).toHaveBeenCalledWith(expect.anything(), id);
  expect(tx.visit.create).toHaveBeenCalledWith({
    data: { accessRequestId: id, verifiedBy: actor.id, checkInAt: expect.any(Date) },
  });
  expect(tx.accessRequest.update).toHaveBeenCalledWith({ where: { id }, data: { status: "CHECKED_IN" } });
  expect(tx.auditLog.createMany).toHaveBeenCalledWith({ data: [
    expect.objectContaining({ action: "VISIT_CHECK_IN", entityId: "visit" }),
    expect.objectContaining({ action: "ACCESS_REQUEST_CHECKED_IN", entityId: id }),
  ] });
});

it("checks in directly with a valid scanned pass", async () => {
  tx.accessRequest.findMany.mockResolvedValue([{ id }]);
  expect(await checkInVisit(actor, { requestId: id, pin: visitPin(id) })).toEqual({ visitorName: "Visitor" });
  expect(tx.accessRequest.findMany.mock.calls[0][0].where.id).toBe(id);
  expect(tx.visit.create).toHaveBeenCalledTimes(1);
});

it("does not consume a pass that was already used when the request is locked", async () => {
  tx.accessRequest.findMany.mockResolvedValue([{ id }]);
  tx.accessRequest.findUnique.mockResolvedValue({
    status: "CHECKED_IN", visit: { id: "existing" },
    property: { status: "ACTIVE", owner: { user: { status: "ACTIVE" } } },
  });
  await expect(checkInVisit(actor, { requestId: id, pin: visitPin(id) })).rejects.toThrow("unused approval");
  expect(tx.visit.create).not.toHaveBeenCalled();
  expect(tx.accessRequest.update).not.toHaveBeenCalled();
});

it("binds scanned codes to their request and logs incorrect codes without storing the code", async () => {
  tx.accessRequest.findMany.mockResolvedValue([{ id }]);
  const pin = visitPin(other);
  await expect(checkInVisit(actor, { requestId: id, pin })).rejects.toThrow("No active visit");
  expect(tx.accessRequest.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id }) }));
  const { startAt, endAt } = tx.accessRequest.findMany.mock.calls[0][0].where;
  expect(startAt.lte.getTime() - endAt.gte.getTime()).toBe(30 * 60_000);
  expect(tx.auditLog.create).toHaveBeenCalledWith({
    data: { action: "VISIT_PIN_REJECTED", entityType: "USER", entityId: actor.id, actorId: actor.id },
  });
  expect(tx.accessRequest.findUnique).not.toHaveBeenCalled();
});

it("does not choose a visit if the manual code is ambiguous", async () => {
  tx.accessRequest.findMany.mockResolvedValue([{ id }, { id }]);
  await expect(checkInVisit(actor, { pin: visitPin(id) })).rejects.toThrow("multiple visits");
  expect(tx.accessRequest.findUnique).not.toHaveBeenCalled();
});

it("checks the verifier session and failed attempt limit before searching", async () => {
  tx.authSession.findFirst.mockResolvedValueOnce(null);
  await expect(checkInVisit(actor, { pin: visitPin(id) })).rejects.toThrow("session");
  tx.auditLog.count.mockResolvedValue(10);
  await expect(checkInVisit(actor, { pin: visitPin(id) })).rejects.toThrow("Too many");
  expect(tx.accessRequest.findMany).not.toHaveBeenCalled();
});
