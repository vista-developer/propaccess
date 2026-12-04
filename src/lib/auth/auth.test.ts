import { afterEach, describe, expect, it, vi } from "vitest";
import { portalDestination } from "./roles";
import { signToken, verifyToken } from "./tokens";
import { createUserSchema, editUserSchema } from "../validators/auth";

afterEach(() => vi.unstubAllEnvs());

describe("user password validation", () => {
  const user = { name: "Test User", email: "user@example.test", status: "ACTIVE" };

  it.each([createUserSchema, editUserSchema])("applies the minimum for the selected role", (schema) => {
    expect(schema.safeParse({ ...user, role: "SUPER_ADMIN", password: "Eight123" }).success).toBe(true);
    expect(schema.safeParse({ ...user, role: "SUPER_ADMIN", password: "Seven12" }).success).toBe(false);
    expect(schema.safeParse({ ...user, role: "STAFF", password: "Eight123" }).success).toBe(false);
    expect(schema.safeParse({ ...user, role: "STAFF", password: "AtLeast12abc" }).success).toBe(true);
  });

  it("allows a blank password only when editing an existing account", () => {
    const staff = { ...user, role: "STAFF", password: "" };
    expect(editUserSchema.safeParse(staff).success).toBe(true);
    expect(createUserSchema.safeParse(staff).success).toBe(false);
  });
});

describe("portal destinations", () => {
  it("keeps users in their role's portal and reserves user management for Super Admins", () => {
    expect(portalDestination("STAFF", "/admin")).toBe("/admin");
    expect(portalDestination("STAFF", "/admin/users/new")).toBe("/admin");
    expect(portalDestination("SUPER_ADMIN", "/admin/users?q=staff")).toBe("/admin/users?q=staff");
    expect(portalDestination("OWNER", "/admin")).toBe("/owner");
    expect(portalDestination("AGENT", "/security")).toBe("/agent");
    expect(portalDestination("SECURITY")).toBe("/security");
  });

  it("rejects external and path-traversal destinations", () => {
    expect(portalDestination("SUPER_ADMIN", "//example.test/admin")).toBe("/admin");
    expect(portalDestination("SUPER_ADMIN", "/admin/../owner")).toBe("/admin");
    expect(portalDestination("SUPER_ADMIN", "/\\example.test/admin")).toBe("/admin");
  });
});

describe("session tokens", () => {
  it("separates access and refresh audiences and rejects expired or modified tokens", async () => {
    vi.stubEnv("AUTH_SECRET", "propaccess-test-secret-for-jwt-verification");
    const claims = { userId: "test-user", sessionId: "test-session", role: "STAFF" } as const;
    const now = Math.floor(Date.now() / 1000);
    const access = await signToken(claims, "access", now + 60);
    const refresh = await signToken(claims, "refresh", now + 60, "rotation-id");
    const expired = await signToken(claims, "access", now - 60);

    await expect(verifyToken(access, "access")).resolves.toEqual(claims);
    await expect(verifyToken(refresh, "refresh")).resolves.toEqual(claims);
    await expect(verifyToken(refresh, "access")).resolves.toBeNull();
    await expect(verifyToken(access, "refresh")).resolves.toBeNull();
    await expect(verifyToken(expired, "access")).resolves.toBeNull();
    await expect(verifyToken(`${access}.modified`, "access")).resolves.toBeNull();
  });
});
