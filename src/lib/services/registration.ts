import "server-only";
import bcrypt from "bcrypt";
import type { z } from "zod";
import { Prisma } from "../../generated/prisma/client";
import { getDb } from "../db";
import type { ownerSchema, propertySchema } from "../validators/registration";
import { attachedDocuments, documentCategories, prepareDocuments, registerDocuments, withStoredDocuments } from "./documents";
import { RegistrationError } from "./registration-error";

export const registryRoles = ["SUPER_ADMIN", "STAFF"] as const;

type Selection =
  | { kind: "owners"; fields: z.infer<typeof ownerSchema> }
  | { kind: "properties"; fields: z.infer<typeof propertySchema> };
type Actor = { id: string; sessionId: string };
type RegistryKind = Selection["kind"];
const pageSize = 30;
const ownerUser = { id: true, name: true, email: true, phone: true, status: true } as const;
const propertyFields = { id: true, ownerId: true, building: true, unitNo: true, type: true, status: true } as const;
const ownerPropertyFields = { id: true, building: true, unitNo: true, type: true, status: true } as const;

export async function listRegistry(kind: RegistryKind, q: string, page: number) {
  const db = getDb();
  const term = { contains: q, mode: "insensitive" } as const;
  const pagination = { skip: (page - 1) * pageSize, take: pageSize + 1 };
  if (kind === "owners") {
    const owners = await db.owner.findMany({
      where: { user: { role: "OWNER", ...(q ? { OR: [{ name: term }, { email: term }] } : {}) } },
      orderBy: [{ user: { name: "asc" } }, { userId: "asc" }],
      select: { user: { select: ownerUser }, _count: { select: { properties: true } } },
      ...pagination,
    });
    return {
      rows: owners.slice(0, pageSize).map(({ user, _count }) => ({
        id: user.id, name: user.name, detail: `${user.email} · ${_count.properties} ${_count.properties === 1 ? "property" : "properties"}`, status: user.status,
      })),
      hasNext: owners.length > pageSize,
      canRegister: true,
    };
  }
  const [properties, anyOwner] = await Promise.all([
    db.property.findMany({
      where: q ? { OR: [{ building: term }, { unitNo: term }, { owner: { user: { name: term } } }] } : {},
      orderBy: [{ building: "asc" }, { unitNo: "asc" }, { id: "asc" }],
      select: { ...propertyFields, owner: { select: { user: { select: { name: true } } } } },
      ...pagination,
    }),
    db.owner.findFirst({ where: { user: { role: "OWNER" } }, select: { userId: true } }),
  ]);
  return {
    rows: properties.slice(0, pageSize).map((property) => ({
      id: property.id, name: `${property.building} · Unit ${property.unitNo}`,
      detail: `${property.owner.user.name} · ${property.type}`, status: property.status,
    })),
    hasNext: properties.length > pageSize,
    canRegister: !!anyOwner,
  };
}

export async function registryForm(kind: RegistryKind, id: string | undefined) {
  const db = getDb();
  if (kind === "owners") {
    const [categories, record] = await Promise.all([
      documentCategories("OWNER"),
      id ? db.owner.findUnique({
        where: { userId: id, user: { role: "OWNER" } }, select: { details: true, user: { select: ownerUser } },
      }) : null,
    ]);
    return {
      categories, owners: [],
      record: record && {
        id: record.user.id, status: record.user.status,
        values: { name: record.user.name, email: record.user.email, phone: record.user.phone ?? "", details: record.details ?? "" },
        documents: await attachedDocuments("OWNER", record.user.id),
      },
    };
  }
  const [categories, owners, record] = await Promise.all([
    documentCategories("PROPERTY"),
    db.owner.findMany({
      where: { user: { role: "OWNER" } }, orderBy: [{ user: { name: "asc" } }, { userId: "asc" }],
      select: { user: { select: ownerUser } },
    }),
    id ? db.property.findUnique({ where: { id }, select: { ...propertyFields, accessInstructions: true } }) : null,
  ]);
  return {
    categories,
    owners: owners.map(({ user }) => ({ value: user.id, label: `${user.name} · ${user.email}${user.status === "INACTIVE" ? " · Inactive" : ""}` })),
    record: record && {
      id: record.id, status: record.status,
      values: { ownerId: record.ownerId, building: record.building, unitNo: record.unitNo, type: record.type, accessInstructions: record.accessInstructions ?? "" },
      documents: await attachedDocuments("PROPERTY", record.id),
    },
  };
}

async function saveOwner(tx: Prisma.TransactionClient, id: string | undefined, fields: Extract<Selection, { kind: "owners" }>["fields"], passwordHash?: string) {
  const { name, email, phone, status } = fields;
  const data = { name, email, phone: phone || null, status };
  const details = fields.details || null;
  if (id) {
    const profile = await tx.owner.findUnique({ where: { userId: id, user: { role: "OWNER" } }, select: { details: true, user: { select: ownerUser } } });
    if (!profile) throw new RegistrationError("This owner no longer exists.");
    if (!name) throw new RegistrationError("Enter the owner's name.", "name");
    const user = await tx.user.update({ where: { id, role: "OWNER" }, data, select: ownerUser });
    await tx.owner.update({ where: { userId: id }, data: { details } });
    if (profile.user.status === "ACTIVE" && status === "INACTIVE") {
      await tx.authSession.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    return { id, action: "OWNER_UPDATED", before: profile.user, after: { ...user, detailsChanged: profile.details !== details } };
  }

  const existing = await tx.user.findUnique({ where: { email }, select: { ...ownerUser, role: true, owner: { select: { userId: true } } } });
  if (existing) {
    if (existing.role !== "OWNER" || existing.owner) throw new RegistrationError("This email is already registered.", "email");
    if (passwordHash) throw new RegistrationError("Leave the password blank to use the existing Owner account.", "password");
    await tx.owner.create({ data: { userId: existing.id, details } });
    return { id: existing.id, action: "OWNER_REGISTERED", after: { accountLinked: true, status: existing.status } };
  }
  if (!name) throw new RegistrationError("Enter the owner's name.", "name");
  if (!passwordHash) throw new RegistrationError("Enter a password for the new account.", "password");
  const user = await tx.user.create({ data: { ...data, role: "OWNER", passwordHash, owner: { create: { details } } }, select: ownerUser });
  return { id: user.id, action: "OWNER_REGISTERED", after: user };
}

async function saveProperty(tx: Prisma.TransactionClient, id: string | undefined, fields: Extract<Selection, { kind: "properties" }>["fields"]) {
  const { accessInstructions, ...properties } = fields;
  const owner = await tx.owner.findUnique({
    where: { userId: properties.ownerId, user: { role: "OWNER" } }, select: { userId: true },
  });
  if (!owner) throw new RegistrationError("Choose a registered owner.", "ownerId");
  const data = { ...properties, accessInstructions: accessInstructions || null };
  if (!id) {
    const property = await tx.property.create({ data, select: propertyFields });
    return { id: property.id, action: "PROPERTY_REGISTERED", after: property };
  }
  const current = await tx.property.findUnique({ where: { id }, select: { ...propertyFields, accessInstructions: true } });
  if (!current) throw new RegistrationError("This property no longer exists.");
  const { accessInstructions: beforeInstructions, ...before } = current;
  const property = await tx.property.update({ where: { id }, data, select: propertyFields });
  return { id, action: "PROPERTY_UPDATED", before, after: { ...property, accessInstructionsChanged: beforeInstructions !== data.accessInstructions } };
}

export async function saveRegistration(actor: Actor, id: string | undefined, selection: Selection, form: FormData) {
  const db = getDb();
  const entityType = selection.kind === "owners" ? "OWNER" : "PROPERTY";
  const documents = await prepareDocuments(form);
  const passwordHash = selection.kind === "owners" && !id && selection.fields.password
    ? await bcrypt.hash(selection.fields.password, 12) : undefined;
  try {
    return await withStoredDocuments(documents, () => db.$transaction(async (tx) => {
      const session = await tx.authSession.findFirst({
        where: { id: actor.sessionId, userId: actor.id, revokedAt: null, expiresAt: { gt: new Date() },
          user: { role: { in: [...registryRoles] }, status: "ACTIVE" } },
        select: { id: true },
      });
      if (!session) throw new RegistrationError("A staff session is required.");
      const result = selection.kind === "owners"
        ? await saveOwner(tx, id, selection.fields, passwordHash)
        : await saveProperty(tx, id, selection.fields);
      await registerDocuments(tx, entityType, result.id, actor.id, documents);
      await tx.auditLog.create({
        data: { actorId: actor.id, action: result.action, entityType, entityId: result.id, before: result.before, after: result.after },
      });
      return result.id;
    }, { isolationLevel: "Serializable", timeout: 15000 }));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") throw new RegistrationError("This email is already registered.", "email");
      if (error.code === "P2034") throw new RegistrationError("This record changed while you were editing. Try saving again.");
    }
    throw error;
  }
}

export async function listOwnerProperties(ownerId: string) {
  return getDb().property.findMany({
    where: { ownerId }, orderBy: [{ building: "asc" }, { unitNo: "asc" }, { id: "asc" }], select: ownerPropertyFields,
  });
}

export async function readOwnerProperty(ownerId: string, id: string) {
  return getDb().property.findUnique({ where: { id, ownerId }, select: ownerPropertyFields });
}
