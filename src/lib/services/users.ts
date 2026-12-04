import "server-only";
import bcrypt from "bcrypt";
import type { z } from "zod";
import { Prisma } from "../../generated/prisma/client";
import { getDb } from "../db";
import type { createUserSchema, editUserSchema } from "../validators/auth";

export const userSelect = { id: true, name: true, email: true, role: true, status: true } as const;
export type ManagedUser = Prisma.UserGetPayload<{ select: typeof userSelect }>;
type Actor = { id: string; sessionId: string };
type ManagedFields = z.infer<typeof createUserSchema> | z.infer<typeof editUserSchema>;
const pageSize = 30;

export async function listUsers(q: string, page: number) {
  const db = getDb();
  const where: Prisma.UserWhereInput = q ? {
    OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }],
  } : {};

  const rows = await db.user.findMany({
    where,
    select: userSelect,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    skip: (page - 1) * pageSize,
    take: pageSize + 1,
  });
  return { users: rows.slice(0, pageSize), nextPage: rows.length > pageSize };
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
  const passwordHash = password ? await bcrypt.hash(password, 12) : undefined;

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
        if (!passwordHash) throw new UserManagementError("Enter a password.");
        const created = await tx.user.create({ data: { ...data, passwordHash }, select: userSelect });
        await tx.auditLog.create({
          data: { actorId: actor.id, action: "USER_CREATED", entityType: "USER", entityId: created.id, after: created },
        });
        return created;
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
      return after;
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") throw new UserManagementError("An account with this email already exists.");
      if (error.code === "P2034") throw new UserManagementError("This account changed while you were editing. Try saving again.");
    }
    throw error;
  }
}
