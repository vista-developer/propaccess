import { getSession } from "@/lib/auth/session";
import { nocEnabled } from "@/lib/features";
import { listNocs, nocReviewRoles } from "@/lib/services/nocs";
import { nocQuerySchema } from "@/lib/validators/noc";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  if (!nocEnabled) return Response.json({ error: "Not found." }, { headers, status: 404 });
  const actor = await getSession();
  if (!actor) return Response.json({ error: "Sign in to continue." }, { headers, status: 401 });
  if (actor.role !== "OWNER" && !nocReviewRoles.some((role) => role === actor.role)) {
    return Response.json({ error: "Access denied." }, { headers, status: 403 });
  }
  const parsed = nocQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { headers, status: 400 });
  return Response.json(await listNocs(actor, parsed.data), { headers });
}
