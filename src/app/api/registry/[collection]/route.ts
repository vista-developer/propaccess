import { getSession } from "@/lib/auth/session";
import { listRegistry, registryRoles } from "@/lib/services/registration";
import { registryKindSchema, registryQuerySchema } from "@/lib/validators/registration";

export async function GET(request: Request, { params }: { params: Promise<{ collection: string }> }) {
  const actor = await getSession();
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  if (!registryRoles.some((role) => role === actor.role)) return Response.json({ error: "Access denied." }, { status: 403 });
  const collection = registryKindSchema.safeParse((await params).collection);
  if (!collection.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const query = registryQuerySchema(collection.data).safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success || query.data.new || query.data.edit) return Response.json({ error: "Invalid request." }, { status: 400 });
  const data = await listRegistry(collection.data, query.data);
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
