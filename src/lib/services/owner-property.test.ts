import { beforeEach, expect, it, vi } from "vitest";
import { newPropertySchema, ownPropertySchema, propertySchema, registrationBuilding } from "../validators/registration";
import { saveRegistration } from "./registration";

vi.mock("server-only", () => ({}));
const tx = vi.hoisted(() => ({
  authSession: { findFirst: vi.fn() },
  owner: { findUnique: vi.fn(), create: vi.fn() },
  property: { findFirst: vi.fn(), create: vi.fn() },
  auditLog: { create: vi.fn() },
}));
vi.mock("../db", () => ({
  getDb: () => ({ $transaction: (run: (client: typeof tx) => unknown) => run(tx) }),
}));

const actor = { id: "owner", sessionId: "session" };
const fields = { building: registrationBuilding, unitNo: "201", type: "Apartment" } as const;
const selection = { kind: "ownProperty", fields } as const;

beforeEach(() => {
  vi.resetAllMocks();
  tx.authSession.findFirst.mockResolvedValue({ id: actor.sessionId });
  tx.owner.findUnique.mockResolvedValue({ userId: actor.id });
  tx.property.create.mockResolvedValue({ id: "property", ownerId: actor.id, ...fields });
});

it("fixes the building for both registration paths and preserves existing buildings on edit", () => {
  const input = {
    unitNo: "201", type: "Apartment", ownerId: "00000000-0000-4000-8000-000000000001",
    accessInstructions: "", status: "ACTIVE",
  };
  const existing = { ...input, building: "Marina Gate" };
  for (const schema of [newPropertySchema, ownPropertySchema]) {
    expect(schema.parse(input).building).toBe("Amal - Port CIty");
    expect(schema.safeParse(existing).success).toBe(false);
  }
  expect(propertySchema.parse(existing).building).toBe("Marina Gate");
});

it("accepts only property details and binds the new record to the owner session", async () => {
  const input = { ...fields, ownerId: "someone-else", status: "INACTIVE", accessInstructions: "private", id: "existing" };
  expect(ownPropertySchema.parse(input)).toEqual(fields);
  expect(ownPropertySchema.safeParse({ ...input, unitNo: " " }).success).toBe(false);
  await saveRegistration(actor, undefined, { ...selection, fields: input }, new FormData());
  expect(tx.authSession.findFirst).toHaveBeenCalledWith(expect.objectContaining({
    where: expect.objectContaining({ id: actor.sessionId, userId: actor.id, revokedAt: null, user: { role: "OWNER", status: "ACTIVE" } }),
  }));
  expect(tx.property.create).toHaveBeenCalledWith(expect.objectContaining({
    data: { ...fields, ownerId: actor.id, status: "ACTIVE", accessInstructions: null },
  }));
  expect(tx.owner.create).not.toHaveBeenCalled();
  expect(tx.auditLog.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ actorId: actor.id, action: "PROPERTY_REGISTERED", entityId: "property", entityType: "PROPERTY" }),
  });
});

it("links an existing owner login on first registration and audits both writes", async () => {
  tx.owner.findUnique.mockResolvedValueOnce(null);
  await saveRegistration(actor, undefined, selection, new FormData());
  expect(tx.owner.create).toHaveBeenCalledWith({ data: { userId: actor.id } });
  expect(tx.auditLog.create.mock.calls.map(([entry]) => entry.data.action)).toEqual(["OWNER_REGISTERED", "PROPERTY_REGISTERED"]);
});

it("blocks edits and rejects a missing or stale owner session", async () => {
  await expect(saveRegistration(actor, "existing", selection, new FormData())).rejects.toThrow("only add");
  tx.authSession.findFirst.mockResolvedValue(null);
  await expect(saveRegistration(actor, undefined, selection, new FormData())).rejects.toThrow("active owner session");
  expect(tx.property.create).not.toHaveBeenCalled();
  expect(tx.auditLog.create).not.toHaveBeenCalled();
});

it("does not create or transfer a registered unit", async () => {
  tx.property.findFirst.mockResolvedValue({ id: "existing" });
  await expect(saveRegistration(actor, undefined, selection, new FormData())).rejects.toThrow("already registered");
  expect(tx.property.create).not.toHaveBeenCalled();
  expect(tx.owner.create).not.toHaveBeenCalled();
});
