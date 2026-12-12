import "server-only";
import type { z } from "zod";
import { Prisma } from "../../generated/prisma/client";
import { hashAccountPassword } from "../auth/password-hash";
import { getDb } from "../db";
import type { ownerSchema, ownPropertySchema, PropertyFilters, propertySchema, RegistryFilters, RegistryKind } from "../validators/registration";
import { attachedDocuments, documentCategories, prepareDocuments, registerDocuments, withStoredDocuments } from "./documents";
import { RegistrationError } from "./registration-error";
import { queueWelcomeEmail } from "./welcome-notification";

export const registryRoles = ["SUPER_ADMIN", "STAFF"] as const;

type Selection =
  | { kind: "owners"; fields: z.infer<typeof ownerSchema> }
  | { kind: "ownProperty"; fields: z.infer<typeof ownPropertySchema> }
  | { kind: "properties"; fields: z.infer<typeof propertySchema> };
type Actor = { id: string; sessionId: string };
const pageSize = 30;
const ownerUser = { id: true, name: true, email: true, phone: true, status: true } as const;
const propertyFields = { id: true, ownerId: true, building: true, unitNo: true, type: true, status: true } as const;
const ownerPropertyFields = { id: true, building: true, unitNo: true, type: true, status: true } as const;

function propertyWhere({ q, status, building, type }: PropertyFilters, searchOwner: boolean): Prisma.PropertyWhereInput {
  const contains = (value: string) => ({ contains: value.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const });
  const where: Prisma.PropertyWhereInput = {};
  if (status) where.status = status;
  if (building) where.building = contains(building);
  if (type) where.type = contains(type);
  if (q) {
    const term = contains(q);
    where.OR = [{ building: term }, { unitNo: term }, { type: term }];
    if (searchOwner) where.OR.push({ owner: { user: { name: term } } });
  }
  return where;
}

export async function listRegistry(kind: RegistryKind, filters: RegistryFilters, exportAll = false) {
  const db = getDb();
  const { q, page, status, assignment } = filters;
  const pagination = { skip: exportAll ? 0 : (page - 1) * pageSize, take: exportAll ? 10001 : pageSize };
  if (kind === "owners") {
    const term = { contains: q, mode: "insensitive" } as const;
    const where: Prisma.OwnerWhereInput = {
      user: { role: "OWNER", status, ...(q ? { OR: [{ name: term }, { email: term }, { phone: term }] } : {}) },
      ...(assignment && { properties: assignment === "WITH" ? { some: {} } : { none: {} } }),
    };
    const [owners, total] = await Promise.all([
      db.owner.findMany({
        where, ...pagination,
        orderBy: [{ user: { name: "asc" } }, { userId: "asc" }],
        select: { user: { select: ownerUser }, _count: { select: { properties: true } } },
      }),
      db.owner.count({ where }),
    ]);
    return {
      rows: owners.map(({ user, _count }) => ({ ...user, properties: _count.properties })),
      total, hasNext: page * pageSize < total, canRegister: true,
    };
  }
  const where = propertyWhere(filters, true);
  const [properties, total, anyOwner] = await Promise.all([
    db.property.findMany({
      where, ...pagination,
      orderBy: [{ building: "asc" }, { unitNo: "asc" }, { id: "asc" }],
      select: { ...ownerPropertyFields, owner: { select: { user: { select: { name: true } } } } },
    }),
    db.property.count({ where }),
    db.owner.findFirst({ where: { user: { role: "OWNER" } }, select: { userId: true } }),
  ]);
  return {
    rows: properties.map(({ owner, ...property }) => ({ ...property, owner: owner.user.name })),
    total, hasNext: page * pageSize < total, canRegister: !!anyOwner,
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
    if (fields.password) throw new RegistrationError("Leave the password blank to use the existing Owner account.", "password");
    await tx.owner.create({ data: { userId: existing.id, details } });
    return { id: existing.id, action: "OWNER_REGISTERED", after: { accountLinked: true, status: existing.status } };
  }
  if (!name) throw new RegistrationError("Enter the owner's name.", "name");
  const user = await tx.user.create({ data: { ...data, role: "OWNER", passwordHash: passwordHash!, owner: { create: { details } } }, select: ownerUser });
  return { id: user.id, action: "OWNER_REGISTERED", after: user, newAccount: true };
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

async function createOwnProperty(tx: Prisma.TransactionClient, ownerId: string, fields: z.infer<typeof ownPropertySchema>) {
  const { building, unitNo, type } = fields;
  const duplicate = await tx.property.findFirst({
    where: { building: { equals: building, mode: "insensitive" }, unitNo: { equals: unitNo, mode: "insensitive" } },
    select: { id: true },
  });
  if (duplicate) throw new RegistrationError("This unit is already registered. Contact your property management team.", "unitNo");

  // Accounts created in user management can have the Owner role without an Owner profile.
  const profile = await tx.owner.findUnique({ where: { userId: ownerId }, select: { userId: true } });
  if (!profile) {
    await tx.owner.create({ data: { userId: ownerId } });
    await tx.auditLog.create({
      data: { actorId: ownerId, action: "OWNER_REGISTERED", entityType: "OWNER", entityId: ownerId,
        after: { accountLinked: true, status: "ACTIVE" } },
    });
  }
  return saveProperty(tx, undefined, { ownerId, building, unitNo, type, status: "ACTIVE", accessInstructions: "" });
}

export async function saveRegistration(actor: Actor, id: string | undefined, selection: Selection, form: FormData) {
  const selfRegistration = selection.kind === "ownProperty";
  if (selfRegistration && id !== undefined) throw new RegistrationError("Owners can only add new properties.");
  const db = getDb();
  const entityType = selection.kind === "owners" ? "OWNER" : "PROPERTY";
  const documents = await prepareDocuments(form);
  const passwordHash = selection.kind === "owners" && !id
    ? await hashAccountPassword(selection.fields.password) : undefined;
  try {
    return await withStoredDocuments(documents, () => db.$transaction(async (tx) => {
      const session = await tx.authSession.findFirst({
        where: { id: actor.sessionId, userId: actor.id, revokedAt: null, expiresAt: { gt: new Date() },
          user: { role: selfRegistration ? "OWNER" : { in: [...registryRoles] }, status: "ACTIVE" } },
        select: { id: true },
      });
      if (!session) throw new RegistrationError(selfRegistration ? "An active owner session is required." : "A staff session is required.");
      const result = selection.kind === "owners"
        ? await saveOwner(tx, id, selection.fields, passwordHash)
        : selection.kind === "ownProperty"
          ? await createOwnProperty(tx, actor.id, selection.fields)
          : await saveProperty(tx, id, selection.fields);
      await registerDocuments(tx, entityType, result.id, actor.id, documents);
      await tx.auditLog.create({
        data: { actorId: actor.id, action: result.action, entityType, entityId: result.id, before: result.before, after: result.after },
      });
      const welcomeId = "newAccount" in result && result.newAccount && result.after.status === "ACTIVE"
        ? await queueWelcomeEmail(tx, actor.id, result.id) : undefined;
      return { id: result.id, welcomeId };
    }, { isolationLevel: "Serializable", timeout: 15000 }));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002" && selection.kind === "owners") throw new RegistrationError("This email is already registered.", "email");
      if (error.code === "P2034") throw new RegistrationError("This record changed while you were editing. Try saving again.");
    }
    throw error;
  }
}

export async function listOwnerProperties(ownerId: string, filters: PropertyFilters) {
  const db = getDb();
  const where = { ...propertyWhere(filters, false), ownerId };
  const [rows, total] = await Promise.all([
    db.property.findMany({
      where, select: ownerPropertyFields,
      orderBy: [{ building: "asc" }, { unitNo: "asc" }, { id: "asc" }],
      skip: (filters.page - 1) * pageSize, take: pageSize,
    }),
    db.property.count({ where }),
  ]);
  return { rows, total, hasNext: filters.page * pageSize < total };
}

export async function readOwnerProperty(ownerId: string, id: string) {
  return getDb().property.findUnique({ where: { id, ownerId }, select: ownerPropertyFields });
}
