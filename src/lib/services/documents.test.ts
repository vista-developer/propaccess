import { expect, it, vi } from "vitest";
import { nocEnabled } from "../features";
import { findDownloadableDocument, prepareAccessRequestDocuments, prepareDocuments } from "./documents";

vi.mock("server-only", () => ({}));
const findUnique = vi.hoisted(() => vi.fn());
vi.mock("../db", () => ({ getDb: () => ({ document: { findUnique } }) }));

it("ignores empty optional controls serialized by Server Actions", async () => {
  const form = new FormData();
  form.set("document:EMIRATES_ID", new File(["%PDF-1.7"], "sample.pdf", { type: "application/pdf" }));
  form.set("document:PASSPORT", new File([], "undefined", { type: "application/octet-stream" }));
  form.set("document:NOC", new File([], "blob", { type: "application/octet-stream" }));
  const documents = await prepareDocuments(form);
  expect(documents.map(({ metadata }) => metadata.categoryCode)).toEqual(["EMIRATES_ID"]);
});

it("requires a valid Emirates ID for new access requests, including when the file control is empty", async () => {
  const form = new FormData();
  await expect(prepareAccessRequestDocuments(form)).rejects.toMatchObject({ field: "documents" });
  form.set("document:EMIRATES_ID", new File([], "blob", { type: "application/octet-stream" }));
  await expect(prepareAccessRequestDocuments(form)).rejects.toMatchObject({ field: "documents" });
  form.set("document:EMIRATES_ID", new File(["invalid"], "id.pdf", { type: "application/pdf" }));
  await expect(prepareAccessRequestDocuments(form)).rejects.toMatchObject({ field: "documents" });
  form.set("document:EMIRATES_ID", new File(["%PDF-1.7"], "id.pdf", { type: "application/pdf" }));
  await expect(prepareAccessRequestDocuments(form)).resolves.toMatchObject([{ metadata: { categoryCode: "EMIRATES_ID" } }]);
});

it("rejects passport uploads on new requests only, even alongside a valid Emirates ID", async () => {
  const form = new FormData();
  const file = new File(["%PDF-1.7"], "sample.pdf", { type: "application/pdf" });
  form.set("document:PASSPORT", file);
  await expect(prepareAccessRequestDocuments(form)).rejects.toMatchObject({ field: "documents" });
  await expect(prepareDocuments(form)).resolves.toHaveLength(1);
  form.set("document:EMIRATES_ID", file);
  await expect(prepareAccessRequestDocuments(form)).rejects.toMatchObject({ field: "documents" });
  form.delete("document:PASSPORT");
  form.append("document:EMIRATES_ID", file);
  await expect(prepareAccessRequestDocuments(form)).rejects.toMatchObject({ field: "documents" });
});

it("allows NOC attachments only when enabled", async () => {
  const form = new FormData();
  form.set("document:NOC", new File(["%PDF-1.7"], "clearance.pdf", { type: "application/pdf" }));
  if (!nocEnabled) {
    await expect(prepareDocuments(form)).rejects.toMatchObject({ field: "documents" });
    return;
  }
  const documents = await prepareDocuments(form);
  expect(documents).toMatchObject([{ metadata: { categoryCode: "NOC", originalFileName: "clearance.pdf" } }]);
});

it.skipIf(nocEnabled)("hides existing NOC files even from direct admin download links", async () => {
  for (const [entityType, categoryCode] of [["NOC_REQUEST", "OTHER"], ["ACCESS_REQUEST", "NOC"]]) {
    findUnique.mockResolvedValueOnce({ entityType, categoryCode, storageKey: "private", originalFileName: "file.pdf", mimeType: "application/pdf" });
    expect(await findDownloadableDocument("file", { id: "admin", role: "SUPER_ADMIN" })).toBeNull();
  }
});

it("rejects a document whose contents disagree with its MIME type", async () => {
  const form = new FormData();
  form.set("document:TITLE_DEED", new File(["not a PDF"], "sample.pdf", { type: "application/pdf" }));
  await expect(prepareDocuments(form)).rejects.toMatchObject({ field: "documents" });
});
