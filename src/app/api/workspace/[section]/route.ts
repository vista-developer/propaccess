import { getSession } from "@/lib/auth/session";
import { dashboardRoles, getDashboard } from "@/lib/services/dashboard";
import { listAccessRequests, listVisits, ownerVisitTimeline } from "@/lib/services/access";
import { listOwnerProperties, readOwnerProperty } from "@/lib/services/registration";
import { ownerPropertyListSchema, registryIdSchema } from "@/lib/validators/registration";
import { listUsers } from "@/lib/services/users";
import { exportRequests } from "@/lib/services/request-export";
import { exportDirectory } from "@/lib/services/directory-export";
import { requestListSchema, visitListSchema, workflowPageSchema } from "@/lib/validators/access";
import { userSearchSchema } from "@/lib/validators/auth";

export async function GET(request: Request, { params }: { params: Promise<{ section: string }> }) {
  const actor = await getSession();
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const section = (await params).section;
  const query = Object.fromEntries(new URL(request.url).searchParams);
  const options = { headers: { "Cache-Control": "private, no-store" } };
  if (section === "dashboard") {
    if (!dashboardRoles.some(role => role === actor.role)) {
      return Response.json({ error: "Access denied." }, { status: 403 });
    }
    return Response.json(await getDashboard(), options);
  }
  if (section === "properties" && actor.role === "OWNER") {
    const parsed = ownerPropertyListSchema.safeParse(query);
    if (!parsed.success) return Response.json({ error: "Invalid filters." }, { status: 400 });
    return Response.json(await listOwnerProperties(actor.id, parsed.data), options);
  }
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
    return Response.json(await listUsers(parsed.data), options);
  }
  if (section === "users-export" || section === "owners-export" || section === "properties-export") {
    return exportDirectory(actor.role, section, query);
  }
  if (section === "requests" || section === "requests-export") {
    const admin = actor.role === "STAFF" || actor.role === "SUPER_ADMIN";
    if (!admin && (section === "requests-export" || !["AGENT", "OWNER"].includes(actor.role))) {
      return Response.json({ error: "Access denied." }, { status: 403 });
    }
    const parsed = requestListSchema.safeParse(query);
    if (!parsed.success) return Response.json({ error: "Invalid filters." }, { status: 400 });
    if (section === "requests-export") return exportRequests(actor, parsed.data);
    return Response.json(await listAccessRequests(actor, parsed.data.page, parsed.data), options);
  }
  if (section === "visits" || section === "visits-export") {
    const security = actor.role === "SECURITY";
    const staff = actor.role === "STAFF" || actor.role === "SUPER_ADMIN";
    const readOnly = section === "visits" && (security || actor.role === "OWNER");
    if (!staff && !readOnly) {
      return Response.json({ error: "Access denied." }, { status: 403 });
    }
    const parsed = visitListSchema(security).safeParse(query);
    if (!parsed.success) return Response.json({ error: "Invalid filters." }, { status: 400 });
    if (section === "visits-export") return exportRequests(actor, parsed.data, "visits");
    return Response.json(await listVisits(actor, parsed.data.page, parsed.data), options);
  }
  return Response.json({ error: "Access denied." }, { status: 403 });
}
