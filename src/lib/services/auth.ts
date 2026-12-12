import "server-only";
import { createHash, randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { getDb } from "../db";
import type { Role } from "../auth/roles";
import { accessTtl, refreshTtl, signToken, verifyToken } from "../auth/tokens";

const dummyHash = bcrypt.hash("propaccess-timing-placeholder", 12);
const windowMs = 15 * 60 * 1000;
let lastThrottleCleanup = 0;

const sessionUser = { id: true, name: true, email: true, role: true, status: true } as const;

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export async function limitAttempts(email: string, purpose: "login" | "reset") {
  const db = getDb();
  const window = Math.floor(Date.now() / windowMs);
  const expiresAt = new Date((window + 1) * windowMs);
  const increment = (key: string) => {
    const id = `${window}:${purpose}:${key}`;
    return db.authThrottle.upsert({
      where: { id },
      create: { id, expiresAt },
      update: { attempts: { increment: 1 } },
      select: { attempts: true },
    });
  };
  if (lastThrottleCleanup !== window) {
    await db.authThrottle.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    lastThrottleCleanup = window;
  }
  if ((await increment("global")).attempts > 300) return false;
  return (await increment(hash(email))).attempts <= (purpose === "reset" ? 3 : 8);
}

async function issueTokens(userId: string, sessionId: string, role: Role, expiresAt: Date) {
  const refreshExpires = Math.floor(expiresAt.getTime() / 1000);
  const accessExpires = Math.min(Math.floor(Date.now() / 1000) + accessTtl, refreshExpires);
  const claims = { userId, sessionId, role };
  const [access, refresh] = await Promise.all([
    signToken(claims, "access", accessExpires),
    signToken(claims, "refresh", refreshExpires, randomUUID()),
  ]);
  return { access, refresh, accessExpires, refreshExpires, role };
}

export type SessionTokens = Awaited<ReturnType<typeof issueTokens>>;

export async function login(email: string, password: string) {
  if (!(await limitAttempts(email, "login"))) return { kind: "limited" } as const;
  const db = getDb();
  const user = await db.user.findUnique({
    where: { email },
    select: { ...sessionUser, passwordHash: true },
  });
  const valid = await bcrypt.compare(password, user?.passwordHash ?? await dummyHash);
  if (!valid || user?.status !== "ACTIVE") return { kind: "invalid" } as const;

  const tokens = await db.$transaction(async (tx) => {
    const current = await tx.user.findUnique({
      where: { id: user.id, status: "ACTIVE", passwordHash: user.passwordHash, email },
      select: { role: true },
    });
    if (!current) return null;
    const sessionId = randomUUID();
    const expiresAt = new Date(Date.now() + refreshTtl * 1000);
    const result = await issueTokens(user.id, sessionId, current.role, expiresAt);
    await tx.authSession.create({
      data: { id: sessionId, userId: user.id, expiresAt, refreshHash: hash(result.refresh) },
    });
    await tx.auditLog.create({
      data: { actorId: user.id, action: "AUTH_SIGN_IN", entityType: "AUTH_SESSION", entityId: sessionId },
    });
    return result;
  }, { isolationLevel: "Serializable" });
  return tokens ? { kind: "success", tokens } as const : { kind: "invalid" } as const;
}

export async function refreshSession(token: string | undefined) {
  const claims = await verifyToken(token, "refresh");
  if (!claims || !token) return null;

  return getDb().$transaction(async (tx) => {
    const current = await tx.authSession.findFirst({
      where: {
        id: claims.sessionId,
        userId: claims.userId,
        refreshHash: hash(token),
        revokedAt: null,
        expiresAt: { gt: new Date() },
        user: { status: "ACTIVE" },
      },
      select: { id: true, expiresAt: true, user: { select: { role: true } } },
    });
    if (!current) return null;
    const tokens = await issueTokens(claims.userId, current.id, current.user.role, current.expiresAt);
    const rotated = await tx.authSession.updateMany({
      where: { id: current.id, refreshHash: hash(token), revokedAt: null, expiresAt: { gt: new Date() } },
      data: { refreshHash: hash(tokens.refresh) },
    });
    if (!rotated.count) return null;
    await tx.auditLog.create({
      data: { actorId: claims.userId, action: "AUTH_REFRESH", entityType: "AUTH_SESSION", entityId: current.id },
    });
    return tokens;
  });
}

export async function revokeSession(access: string | undefined, refresh: string | undefined) {
  const accessClaims = await verifyToken(access, "access");
  const claims = accessClaims ?? await verifyToken(refresh, "refresh");
  if (!claims) return;

  await getDb().$transaction(async (tx) => {
    const revoked = await tx.authSession.updateMany({
      where: {
        id: claims.sessionId,
        userId: claims.userId,
        revokedAt: null,
        ...(!accessClaims && refresh ? { refreshHash: hash(refresh) } : {}),
      },
      data: { revokedAt: new Date() },
    });
    if (revoked.count) {
      await tx.auditLog.create({
        data: { actorId: claims.userId, action: "AUTH_SIGN_OUT", entityType: "AUTH_SESSION", entityId: claims.sessionId },
      });
    }
  });
}

export async function readActiveSession(token: string | undefined) {
  const claims = await verifyToken(token, "access");
  if (!claims) return null;

  const session = await getDb().authSession.findFirst({
    where: {
      id: claims.sessionId,
      userId: claims.userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      user: { status: "ACTIVE" },
    },
    select: { id: true, user: { select: sessionUser } },
  });
  return session ? { sessionId: session.id, ...session.user } : null;
}
