import "server-only";
import type { z } from "zod";
import { Prisma } from "../../generated/prisma/client";
import { hashAccountPassword } from "../auth/password-hash";
import { getDb } from "../db";
import type { managedUserSchema, userSearchSchema } from "../validators/auth";
import { queueWelcomeEmail, welcomeSelection, welcomeStatus } from "./welcome-notification";

export const userSelect = { id: true, name: true, email: true, role: true, status: true } as const;
export type ManagedUser = Prisma.UserGetPayload<{ select: typeof userSelect }>;
export type ListedUser = ManagedUser & { welcome: ReturnType<typeof welcomeStatus> };
type Actor = { id: string; sessionId: string };
type ManagedFields = z.infer<typeof managedUserSchema>;
const pageSize = 30;

export async function listUsers({ q, page, status, role }: z.infer<typeof userSearchSchema>, exportAll = false) {
  const db = getDb();
  const term = { contains: q, mode: "insensitive" } as const;
  const where: Prisma.UserWhereInput = {
    status, role, ...(q && { OR: [{ name: term }, { email: term }] }),
  };
  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      select: { ...userSelect, notifications: welcomeSelection },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: exportAll ? 0 : (page - 1) * pageSize,
      take: exportAll ? 10001 : pageSize,
    }),
    db.user.count({ where }),
  ]);
  const rows: ListedUser[] = users.map(({ notifications, ...user }) => ({
    ...user, welcome: welcomeStatus(notifications[0]),
  }));
  return { rows, total, hasNext: page * pageSize < total, canRegister: true };
}

export async function findManagedUser(id: string) {
  return getDb().user.findUnique({ where: { id }, select: userSelect });
}

export class UserManagementError extends Error {}

export async function saveManagedUser(actor: Actor, id: string | undefined, fields: ManagedFields) {
  const { password, ...data } = fields;
  if (actor.id === id && (data.role !== "SUPER_ADMIN" || data.status !== "ACTIVE")) {
    throw new UserManagementError("You must keep your own Super Admin account active.");
  }
  const passwordHash = id && !password ? undefined : await hashAccountPassword(password);

  try {
    return await getDb().$transaction(async (tx) => {
      const actorSession = await tx.authSession.findFirst({
        where: {
          id: actor.sessionId,
          userId: actor.id,
          expiresAt: { gt: new Date() },
          revokedAt: null,
          user: { role: "SUPER_ADMIN", status: "ACTIVE" },
        },
        select: { id: true },
      });
      if (!actorSession) throw new UserManagementError("A Super Admin session is required.");

      if (!id) {
        const created = await tx.user.create({ data: { ...data, passwordHash: passwordHash! }, select: userSelect });
        await tx.auditLog.create({
          data: { actorId: actor.id, action: "USER_CREATED", entityType: "USER", entityId: created.id, after: created },
        });
        const welcomeId = created.status === "ACTIVE" ? await queueWelcomeEmail(tx, actor.id, created.id) : undefined;
        return { user: created, welcomeId };
      }

      const before = await tx.user.findUnique({ where: { id }, select: userSelect });
      if (!before) throw new UserManagementError("This user no longer exists.");
      if (data.role !== "OWNER" && await tx.owner.findUnique({ where: { userId: id }, select: { userId: true } })) {
        throw new UserManagementError("A registered owner's role cannot be changed. You can deactivate the account.");
      }
      const after = await tx.user.update({
        where: { id },
        data: { ...data, ...(passwordHash ? { passwordHash } : {}) },
        select: userSelect,
      });
      if (passwordHash || before.role !== after.role || before.status !== after.status) {
        await tx.authSession.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "USER_UPDATED",
          entityType: "USER",
          entityId: id,
          before,
          after: { ...after, passwordChanged: Boolean(passwordHash) },
        },
      });
      return { user: after, welcomeId: undefined };
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") throw new UserManagementError("An account with this email already exists.");
      if (error.code === "P2034") throw new UserManagementError("This account changed while you were editing. Try saving again.");
    }
    throw error;
  }
}
