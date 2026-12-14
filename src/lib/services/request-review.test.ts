import { beforeEach, expect, it, vi } from "vitest";
import { createAccessRequest } from "./access";

vi.mock("server-only", () => ({}));
vi.mock("./documents", () => ({
  prepareAccessRequestDocuments: vi.fn(async () => []),
  withStoredDocuments: (_files: unknown, save: () => Promise<unknown>) => save(),
  registerDocuments: vi.fn(),
}));
const tx = vi.hoisted(() => ({
  authSession: { findFirst: vi.fn() },
  agent: { findUnique: vi.fn() },
  property: { findUnique: vi.fn() },
  accessRequest: { create: vi.fn() },
  user: { findMany: vi.fn() },
  notification: { createManyAndReturn: vi.fn() },
  auditLog: { create: vi.fn(), createMany: vi.fn() },
}));
vi.mock("../db", () => ({
  getDb: () => ({ $transaction: (save: (client: typeof tx) => unknown) => save(tx) }),
}));

const actor = { id: crypto.randomUUID(), sessionId: crypto.randomUUID() };
const requestId = crypto.randomUUID();
const fields = {
  visitorName: "Test Agent", visitorPhone: "+971501234567", purpose: "Viewing", propertyId: crypto.randomUUID(),
  startAt: "2099-12-15T12:00:00Z", endAt: "2099-12-15T13:00:00Z",
};
const reviewers = [{ id: crypto.randomUUID() }, { id: crypto.randomUUID() }];
const jobs = reviewers.map(() => ({ id: crypto.randomUUID() }));

beforeEach(() => {
  vi.resetAllMocks();
  tx.authSession.findFirst.mockResolvedValue({ id: actor.sessionId });
  tx.property.findUnique.mockResolvedValue({ status: "ACTIVE", ownerId: actor.id, owner: { user: { status: "ACTIVE" } } });
  tx.agent.findUnique.mockResolvedValue({ userId: actor.id });
  tx.accessRequest.create.mockResolvedValue({ id: requestId });
  tx.user.findMany.mockResolvedValue(reviewers);
  tx.notification.createManyAndReturn.mockResolvedValue(jobs);
});

it.each(["OWNER", "AGENT"] as const)("queues one audited email per active reviewer on %s submission", async role => {
  const saved = await createAccessRequest({ ...actor, role }, fields, new FormData());
  expect(saved.notificationIds).toEqual(jobs.map(job => job.id));
  expect(tx.user.findMany).toHaveBeenCalledWith({
    where: { status: "ACTIVE", role: { in: ["SUPER_ADMIN", "STAFF"] } }, select: { id: true },
  });
  expect(tx.notification.createManyAndReturn).toHaveBeenCalledWith({
    data: reviewers.map(({ id }) => ({
      userId: id, type: "ACCESS_REQUEST_SUBMITTED", emailNextAt: expect.any(Date),
      payload: { actorId: actor.id, requestId },
    })),
    select: { id: true },
  });
  expect(tx.auditLog.createMany).toHaveBeenCalledWith({
    data: jobs.map(({ id }) => ({
      actorId: actor.id, action: "EMAIL_NOTIFICATION_QUEUED", entityType: "NOTIFICATION",
      entityId: id, after: { type: "ACCESS_REQUEST_SUBMITTED", requestId },
    })),
  });
});

it("does not alert reviewers for Super Admin submissions or when nobody is eligible", async () => {
  await createAccessRequest({ ...actor, role: "SUPER_ADMIN" }, fields, new FormData());
  expect(tx.user.findMany).not.toHaveBeenCalled();
  tx.user.findMany.mockResolvedValue([]);
  const saved = await createAccessRequest({ ...actor, role: "OWNER" }, fields, new FormData());
  expect(saved.notificationIds).toEqual([]);
  expect(tx.notification.createManyAndReturn).not.toHaveBeenCalled();
});

it("does not alert reviewers on an unauthorized submission", async () => {
  await expect(createAccessRequest({ ...actor, role: "OWNER", id: crypto.randomUUID() }, fields, new FormData()))
    .rejects.toThrow("Choose one of your properties");
  expect(tx.notification.createManyAndReturn).not.toHaveBeenCalled();
});
