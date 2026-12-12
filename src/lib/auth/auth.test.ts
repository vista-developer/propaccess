import { afterEach, describe, expect, it, vi } from "vitest";
import { parseReset, resetToken } from "./reset";
import { generatePassword } from "./password";
import { portalDestination, roles } from "./roles";
import { signToken, verifyToken } from "./tokens";
import { loginSchema, managedUserSchema, passwordSchema } from "../validators/auth";
import { ownerSchema } from "../validators/registration";

afterEach(() => vi.unstubAllEnvs());

describe("user password validation", () => {
  const user = { name: "Test User", email: "user@example.test", status: "ACTIVE" };

  it.each(roles)("allows an optional password with an eight-character minimum for %s", (role) => {
    expect(managedUserSchema.parse({ ...user, role }).password).toBe("");
    expect(managedUserSchema.safeParse({ ...user, role, password: "" }).success).toBe(true);
    expect(managedUserSchema.safeParse({ ...user, role, password: "Eight123" }).success).toBe(true);
    expect(managedUserSchema.safeParse({ ...user, role, password: "Seven12" }).success).toBe(false);
  });

  it("allows blank owner passwords but requires a password during email setup or recovery", () => {
    const owner = { ...user, phone: "", details: "" };
    expect(ownerSchema.parse(owner).password).toBe("");
    expect(ownerSchema.safeParse({ ...owner, password: "" }).success).toBe(true);
    expect(passwordSchema.safeParse("").success).toBe(false);
    expect(loginSchema.safeParse({ email: user.email, password: "" }).success).toBe(false);
    for (const password of ["Seven12", "é".repeat(37)]) {
      expect(ownerSchema.safeParse({ ...owner, password }).success).toBe(false);
      expect(passwordSchema.safeParse(password).success).toBe(false);
      expect(loginSchema.safeParse({ email: user.email, password }).success).toBe(false);
    }
    for (const password of ["Eight123", generatePassword()]) {
      expect(ownerSchema.safeParse({ ...owner, password }).success).toBe(true);
      expect(passwordSchema.safeParse(password).success).toBe(true);
      expect(loginSchema.safeParse({ email: user.email, password }).success).toBe(true);
    }
  });
});

describe("portal destinations", () => {
  it("keeps users in their role's portal and reserves user management for Super Admins", () => {
    expect(portalDestination("STAFF", "/admin")).toBe("/admin");
    expect(portalDestination("STAFF", "/admin/users/new")).toBe("/admin");
    expect(portalDestination("SUPER_ADMIN", "/admin/users?q=staff")).toBe("/admin/users?q=staff");
    expect(portalDestination("OWNER", "/admin")).toBe("/owner");
    expect(portalDestination("AGENT", "/security")).toBe("/agent");
    expect(portalDestination("SECURITY")).toBe("/security/visits");
    expect(portalDestination("SECURITY", "/security")).toBe("/security/visits");
    expect(portalDestination("SECURITY", "/security/visits?q=gate")).toBe("/security/visits?q=gate");
    expect(portalDestination("SECURITY", "/admin/visits")).toBe("/security/visits");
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

it("binds a reset link to one account version and expires it after 15 minutes", () => {
  vi.stubEnv("AUTH_SECRET", "x".repeat(32));
  const user = { id: crypto.randomUUID(), email: "user@example.test", passwordHash: "old", updatedAt: new Date() };
  const token = resetToken(user);
  const parsed = parseReset(token);
  expect(parsed?.valid(user)).toBe(true);
  expect(parsed?.valid({ ...user, passwordHash: "new" })).toBe(false);
  expect(parsed?.valid({ ...user, email: "other@example.test" })).toBe(false);
  expect(parseReset(token.replace(user.id, crypto.randomUUID()))?.valid(user)).toBe(false);
  expect(parseReset("invalid")).toBeNull();
  const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 900_000);
  try {
    expect(parsed?.valid(user)).toBe(false);
  } finally {
    clock.mockRestore();
  }
});
