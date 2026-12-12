import { beforeEach, expect, it, vi } from "vitest";
import { listParams, userSearchSchema } from "../validators/auth";
import { ownerPropertyListSchema, registryQuerySchema } from "../validators/registration";
import { exportDirectory } from "./directory-export";
import { listOwnerProperties, listRegistry } from "./registration";
import { listUsers } from "./users";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({
  owner: { findMany: vi.fn(), count: vi.fn(), findFirst: vi.fn() },
  property: { findMany: vi.fn(), count: vi.fn() },
  user: { findMany: vi.fn(), count: vi.fn() },
}));
vi.mock("../db", () => ({ getDb: () => db }));

const person = { id: "owner", name: "Sam", email: "sam@example.test", status: "ACTIVE" };

beforeEach(() => {
  vi.resetAllMocks();
  db.owner.findMany.mockResolvedValue([{ user: { ...person, phone: "+971123456789" }, _count: { properties: 2 } }]);
  db.owner.count.mockResolvedValue(61);
  db.owner.findFirst.mockResolvedValue({ userId: "owner" });
  db.property.findMany.mockResolvedValue([{
    id: "property", building: "Marina", unitNo: "001", type: "Apartment", owner: { user: { name: "Sam" } }, status: "ACTIVE",
  }]);
  db.property.count.mockResolvedValue(1);
  db.user.findMany.mockResolvedValue([{ ...person, role: "OWNER", notifications: [] }]);
  db.user.count.mockResolvedValue(1);
});

it("keeps filters across pages and uses identical criteria for owner rows and totals", async () => {
  const filters = registryQuerySchema("owners").parse({ assignment: "WITH", status: "ACTIVE", q: " Sam ", page: "2" });
  expect(listParams(filters)).toEqual({ page: 2, query: "q=Sam&status=ACTIVE&assignment=WITH" });
  const result = await listRegistry("owners", filters);
  expect(result).toMatchObject({ total: 61, hasNext: true, rows: [{ name: "Sam", properties: 2 }] });
  const { where, skip, take } = db.owner.findMany.mock.calls[0][0];
  expect({ skip, take }).toEqual({ skip: 30, take: 30 });
  expect(where).toMatchObject({ user: { role: "OWNER", status: "ACTIVE" }, properties: { some: {} } });
  expect(where.user.OR).toContainEqual({ phone: { contains: "Sam", mode: "insensitive" } });
  expect(db.owner.count).toHaveBeenCalledWith({ where });
});

it("combines property filters with search and preserves the register-owner prerequisite", async () => {
  db.owner.findFirst.mockResolvedValueOnce(null);
  const filters = registryQuerySchema("properties").parse({ building: "Mar", type: "Apart", q: "001" });
  const result = await listRegistry("properties", filters);
  expect(result).toMatchObject({ canRegister: false, rows: [{ unitNo: "001", owner: "Sam" }] });
  const { where } = db.property.findMany.mock.calls[0][0];
  expect(where).toMatchObject({ building: { contains: "Mar" }, type: { contains: "Apart" } });
  expect(where.OR).toContainEqual({ unitNo: { contains: "001", mode: "insensitive" } });
  expect(db.property.count).toHaveBeenCalledWith({ where });
});

it("scopes My Properties search, counts and pages to the signed-in owner", async () => {
  db.property.count.mockResolvedValueOnce(61);
  const filters = ownerPropertyListSchema.parse({
    ownerId: "someone-else", q: " 01_ ", building: "Gate", type: "Apartment", status: "ACTIVE", page: "2",
  });
  expect(filters).not.toHaveProperty("ownerId");
  expect(listParams(filters)).toEqual({ page: 2, query: "q=01_&status=ACTIVE&building=Gate&type=Apartment" });
  const result = await listOwnerProperties("signed-in-owner", filters);
  expect(result).toMatchObject({ total: 61, hasNext: true });
  const { where, skip, take, select } = db.property.findMany.mock.calls[0][0];
  const term = { contains: "01\\_", mode: "insensitive" };
  expect(where).toEqual({
    ownerId: "signed-in-owner", status: "ACTIVE",
    building: { contains: "Gate", mode: "insensitive" }, type: { contains: "Apartment", mode: "insensitive" },
    OR: [{ building: term }, { unitNo: term }, { type: term }],
  });
  expect(select).toEqual({ id: true, building: true, unitNo: true, type: true, status: true });
  expect({ skip, take }).toEqual({ skip: 30, take: 30 });
  expect(db.property.count).toHaveBeenCalledWith({ where });
});

it("supports an empty owner portfolio and rejects invalid property filters", async () => {
  db.property.findMany.mockResolvedValueOnce([]);
  db.property.count.mockResolvedValueOnce(0);
  expect(await listOwnerProperties("owner", ownerPropertyListSchema.parse({}))).toEqual({ rows: [], total: 0, hasNext: false });
  expect(db.property.count).toHaveBeenCalledWith({ where: { ownerId: "owner" } });
  for (const values of [{ status: "OTHER" }, { page: 0 }, { q: "a".repeat(101) }]) {
    expect(ownerPropertyListSchema.safeParse(values).success).toBe(false);
  }
});

it("filters users by role and status while keeping the invitation state", async () => {
  const result = await listUsers(userSearchSchema.parse({ role: "OWNER", status: "ACTIVE" }));
  expect(result.rows).toEqual([{ ...person, role: "OWNER", welcome: "UNSENT" }]);
  expect(db.user.count).toHaveBeenCalledWith({ where: { role: "OWNER", status: "ACTIVE" } });
  expect(db.user.findMany.mock.calls[0][0].select).not.toHaveProperty("passwordHash");
});

it("rejects unauthorized exports and invalid filters before querying", async () => {
  expect((await exportDirectory("STAFF", "users-export", {})).status).toBe(403);
  expect((await exportDirectory("OWNER", "properties-export", {})).status).toBe(403);
  expect((await exportDirectory("SECURITY", "owners-export", {})).status).toBe(403);
  expect((await exportDirectory("SUPER_ADMIN", "users-export", { role: "UNKNOWN" })).status).toBe(400);
  expect((await exportDirectory("STAFF", "owners-export", { building: "Marina" })).status).toBe(400);
  expect((await exportDirectory("STAFF", "properties-export", { status: "UNKNOWN" })).status).toBe(400);
  for (const model of Object.values(db)) expect(model.findMany).not.toHaveBeenCalled();
});

it.each(["users-export", "owners-export", "properties-export"] as const)("exports all filtered pages for %s", async section => {
  const response = await exportDirectory(section === "users-export" ? "SUPER_ADMIN" : "STAFF", section, { page: "2", status: "ACTIVE" });
  const model = section === "users-export" ? db.user : section === "owners-export" ? db.owner : db.property;
  const { where, skip, take } = model.findMany.mock.calls[0][0];
  expect({ skip, take }).toEqual({ skip: 0, take: 10001 });
  expect((where.user ?? where).status).toBe("ACTIVE");
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("content-disposition")).toContain(section.split("-")[0] + ".xlsx");
  expect(Buffer.from(await response.arrayBuffer()).subarray(0, 2).toString()).toBe("PK");
});
