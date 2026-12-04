import { getSession } from "@/lib/auth/session";
import { listAccessRequests, listVisits, ownerVisitTimeline } from "@/lib/services/access";
import { listOwnerProperties, readOwnerProperty } from "@/lib/services/registration";
import { registryIdSchema } from "@/lib/validators/registration";
import { listUsers } from "@/lib/services/users";
import { workflowPageSchema } from "@/lib/validators/access";
import { userSearchSchema } from "@/lib/validators/auth";

export async function GET(request: Request, { params }: { params: Promise<{ section: string }> }) {
  const actor = await getSession();
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const section = (await params).section;
  const query = Object.fromEntries(new URL(request.url).searchParams);
  const options = { headers: { "Cache-Control": "private, no-store" } };
  if (section === "properties" && actor.role === "OWNER") return Response.json(await listOwnerProperties(actor.id), options);
  if (section === "property" && actor.role === "OWNER") {
    const id = registryIdSchema.safeParse(query.id);
    const page = workflowPageSchema.safeParse(query);
    if (!id.success || !page.success) return Response.json({ error: "Invalid request." }, { status: 400 });
    const property = await readOwnerProperty(actor.id, id.data);
    if (!property) return Response.json({ error: "Property not found." }, { status: 404 });
    return Response.json({ property, timeline: await ownerVisitTimeline(actor.id, id.data, page.data.page) }, options);
  }
  if (section === "users" && actor.role === "SUPER_ADMIN") {
    const parsed = userSearchSchema.safeParse(query);
    if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
    return Response.json(await listUsers(parsed.data.q, parsed.data.page), options);
  }
  const parsed = workflowPageSchema.safeParse(query);
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  if (section === "requests" && ["AGENT", "OWNER", "STAFF", "SUPER_ADMIN"].includes(actor.role)) return Response.json(await listAccessRequests(actor, parsed.data.page), options);
  if (section === "visits" && ["STAFF", "SUPER_ADMIN", "SECURITY"].includes(actor.role)) return Response.json(await listVisits(actor, parsed.data.page), options);
  return Response.json({ error: "Access denied." }, { status: 403 });
}
