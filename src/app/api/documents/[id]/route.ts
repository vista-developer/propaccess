import { getSession } from "@/lib/auth/session";
import { downloadDocument } from "@/lib/services/document-storage";
import { findDownloadableDocument } from "@/lib/services/documents";
import { registryRoles } from "@/lib/services/registration";
import { registryIdSchema } from "@/lib/validators/registration";

const options = { headers: { "Cache-Control": "private, no-store" } };

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getSession();
  if (!actor) return Response.json({ error: { code: "UNAUTHORIZED", message: "Sign in to continue." } }, { ...options, status: 401 });
  if (actor.role !== "OWNER" && !registryRoles.some((role) => role === actor.role)) {
    return Response.json({ error: { code: "FORBIDDEN", message: "You do not have access to this document." } }, { ...options, status: 403 });
  }
  const id = registryIdSchema.safeParse((await context.params).id);
  const document = id.success ? await findDownloadableDocument(id.data, actor) : null;
  if (!document) {
    return Response.json({ error: { code: "NOT_FOUND", message: "Document not found." } }, { ...options, status: 404 });
  }
  try {
    return await downloadDocument(document.storageKey, document.filename, document.mimeType);
  } catch {
    return Response.json({ error: { code: "DOCUMENT_UNAVAILABLE", message: "The document could not be downloaded." } }, { ...options, status: 503 });
  }
}
