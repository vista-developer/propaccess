import { expect, it, vi } from "vitest";
import { prepareDocuments } from "./documents";

vi.mock("server-only", () => ({}));

it("ignores empty optional controls serialized by Server Actions", async () => {
  const form = new FormData();
  form.set("document:EMIRATES_ID", new File(["%PDF-1.7"], "sample.pdf", { type: "application/pdf" }));
  form.set("document:PASSPORT", new File([], "undefined", { type: "application/octet-stream" }));
  const documents = await prepareDocuments(form);
  expect(documents.map(({ metadata }) => metadata.categoryCode)).toEqual(["EMIRATES_ID"]);
});

it("rejects a document whose contents disagree with its MIME type", async () => {
  const form = new FormData();
  form.set("document:TITLE_DEED", new File(["not a PDF"], "sample.pdf", { type: "application/pdf" }));
  await expect(prepareDocuments(form)).rejects.toMatchObject({ field: "documents" });
});
