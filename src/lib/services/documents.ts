import "server-only";
import { z } from "zod";
import { Prisma } from "../../generated/prisma/client";
import { getDb } from "../db";
import { nocEnabled } from "../features";
import { documentCategoryCode, documentTypes, maxFileBytes, maxUploadBytes } from "../validators/registration";
import { discardStoredDocument, newStorageKey, storeDocument } from "./document-storage";
import { RegistrationError } from "./registration-error";
import type { Role } from "../auth/roles";

export type DocumentEntity = "OWNER" | "PROPERTY" | "ACCESS_REQUEST" | "NOC_REQUEST";
const safeLabel = z.string().trim().max(120);
const fileSchema = z.file().min(1).max(maxFileBytes).mime([...documentTypes]);

function matchesType(bytes: Uint8Array, type: string) {
  const signature = type === "application/pdf" ? [37, 80, 68, 70, 45]
    : type === "image/jpeg" ? [255, 216, 255]
    : [137, 80, 78, 71, 13, 10, 26, 10];
  return signature.every((byte, index) => bytes[index] === byte);
}

export async function prepareDocuments(form: FormData) {
  const entries = [...form.entries()].filter(([key, value]) => {
    if (!key.startsWith("document:")) return false;
    // Server Actions can serialize an empty file control as a zero-byte blob.
    return !(value instanceof File && value.size === 0 && ["", "blob", "undefined"].includes(value.name)
      && (!value.type || value.type === "application/octet-stream"));
  });
  const label = safeLabel.safeParse(form.get("otherDocumentLabel") ?? "");
  if (!label.success) throw new RegistrationError("Use at most 120 characters for the document name.", "documents");
  if (entries.length > 10 || entries.reduce((size, [, value]) => size + (value instanceof File ? value.size : 0), 0) > maxUploadBytes) {
    throw new RegistrationError("Upload up to 10 files and 10 MB per save.", "documents");
  }
  return Promise.all(entries.map(async ([key, value]) => {
    if (!nocEnabled && key === "document:NOC") {
      throw new RegistrationError("This document category is unavailable. Refresh and try again.", "documents");
    }
    const categoryCode = documentCategoryCode.safeParse(key.slice("document:".length));
    const file = fileSchema.safeParse(value);
    if (!categoryCode.success || !file.success) {
      throw new RegistrationError("Choose a PDF, JPG, or PNG file up to 5 MB.", "documents");
    }
    const content = new Uint8Array(await file.data.arrayBuffer());
    if (!matchesType(content, file.data.type)) throw new RegistrationError("The document contents do not match its file type.", "documents");
    const filename = file.data.name.split(/[\\/]/).at(-1)?.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 200);
    return {
      content,
      metadata: {
        categoryCode: categoryCode.data,
        label: categoryCode.data === "OTHER" ? label.data || null : null,
        storageKey: newStorageKey(),
        originalFileName: filename || "document",
        mimeType: file.data.type,
        sizeBytes: file.data.size,
      },
    };
  }));
}

type PreparedDocument = Awaited<ReturnType<typeof prepareDocuments>>[number];

export async function prepareAccessRequestDocuments(form: FormData) {
  const documents = await prepareDocuments(form);
  const codes = documents.map(({ metadata }) => metadata.categoryCode);
  if (!codes.includes("EMIRATES_ID")) {
    throw new RegistrationError("Upload the agent's Emirates ID.", "documents");
  }
  if (codes.some(code => code !== "EMIRATES_ID" && !(nocEnabled && code === "NOC"))) {
    throw new RegistrationError("This document category is unavailable for access requests.", "documents");
  }
  if (new Set(codes).size !== codes.length) {
    throw new RegistrationError("Upload only one file per document type.", "documents");
  }
  return documents;
}

export async function documentCategories(entityType: DocumentEntity) {
  return getDb().documentCategory.findMany({
    where: { entityType, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    select: { code: true, label: true },
  });
}

export async function attachedDocuments(entityType: DocumentEntity, entityId: string) {
  const byEntity = await attachedDocumentsByEntity(entityType, [entityId]);
  return byEntity.get(entityId) ?? [];
}

export async function attachedDocumentsByEntity(entityType: DocumentEntity, entityIds: string[]) {
  const rows = await getDb().document.findMany({
    where: { entityType, entityId: { in: entityIds } },
    orderBy: { createdAt: "desc" },
    select: { id: true, entityId: true, label: true, originalFileName: true, storageKey: true, category: { select: { label: true } } },
  });
  const format = (row: (typeof rows)[number]) => ({
    id: row.id, label: row.label, categoryLabel: row.category.label,
    fileName: row.originalFileName, downloadable: !!row.storageKey,
  });
  const byEntity = new Map<string, ReturnType<typeof format>[]>();
  for (const row of rows) {
    const items = byEntity.get(row.entityId);
    if (items) items.push(format(row));
    else byEntity.set(row.entityId, [format(row)]);
  }
  return byEntity;
}

export async function findDownloadableDocument(id: string, actor: { id: string; role: Role }) {
  const staff = actor.role === "STAFF" || actor.role === "SUPER_ADMIN";
  const db = getDb();
  const document = await db.document.findUnique({
    where: { id },
    select: { entityType: true, entityId: true, categoryCode: true, storageKey: true, originalFileName: true, mimeType: true },
  });
  if (!document?.storageKey || !document.originalFileName || !document.mimeType) return null;
  if (!nocEnabled && (document.entityType === "NOC_REQUEST" || document.categoryCode === "NOC")) return null;
  if (document.entityType === "NOC_REQUEST") {
    if (!staff && actor.role !== "OWNER") return null;
    const request = await db.nocRequest.findUnique({
      where: { id: document.entityId, ...(staff ? {} : { ownerId: actor.id }) },
      select: { id: true },
    });
    if (!request) return null;
    return { storageKey: document.storageKey, filename: document.originalFileName, mimeType: document.mimeType };
  }
  if (!staff) return null;
  if (document.entityType === "OWNER") {
    const owner = await db.owner.findUnique({ where: { userId: document.entityId }, select: { userId: true } });
    if (!owner) return null;
  } else if (document.entityType === "PROPERTY") {
    const property = await db.property.findUnique({ where: { id: document.entityId }, select: { id: true } });
    if (!property) return null;
  } else if (document.entityType === "ACCESS_REQUEST") {
    const request = await db.accessRequest.findUnique({ where: { id: document.entityId }, select: { id: true } });
    if (!request) return null;
  } else {
    return null;
  }
  return { storageKey: document.storageKey, filename: document.originalFileName, mimeType: document.mimeType };
}

export async function withStoredDocuments<T>(documents: PreparedDocument[], save: () => Promise<T>) {
  const attempted: string[] = [];
  let saving = false;
  try {
    for (const { content, metadata } of documents) {
      attempted.push(metadata.storageKey);
      try {
        await storeDocument(metadata.storageKey, content, metadata.mimeType);
      } catch {
        throw new RegistrationError("Could not store the documents. Check private storage and try again.", "documents");
      }
    }
    saving = true;
    return await save();
  } catch (error) {
    const rejected = error instanceof RegistrationError || (
      error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2003", "P2025", "P2034"].includes(error.code)
    );
    // Keep files if a connection failure leaves the transaction outcome uncertain.
    if (attempted.length && (!saving || rejected)) {
      const registered = await getDb().document.findMany({
        where: { storageKey: { in: attempted } }, select: { storageKey: true },
      }).catch(() => null);
      if (registered) {
        const keys = new Set(registered.map((row) => row.storageKey));
        await Promise.allSettled(attempted.filter((key) => !keys.has(key)).map(discardStoredDocument));
      }
    }
    throw error;
  }
}

export async function registerDocuments(
  tx: Prisma.TransactionClient, entityType: DocumentEntity, entityId: string, actorId: string, documents: PreparedDocument[],
) {
  if (!documents.length) return;
  const codes = new Set(documents.map(({ metadata }) => metadata.categoryCode));
  const categories = await tx.documentCategory.count({ where: { entityType, isActive: true, code: { in: [...codes] } } });
  if (categories !== codes.size) throw new RegistrationError("Choose an active document category for this record.", "documents");
  for (const { metadata } of documents) {
    const document = await tx.document.create({
      data: { ...metadata, entityType, entityId, uploadedBy: actorId }, select: { id: true },
    });
    await tx.auditLog.create({
      data: {
        actorId, action: "DOCUMENT_UPLOADED", entityType: "DOCUMENT", entityId: document.id,
        after: { targetType: entityType, targetId: entityId, categoryCode: metadata.categoryCode, sizeBytes: metadata.sizeBytes },
      },
    });
  }
}
