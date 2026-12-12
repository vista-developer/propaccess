import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/roles";
import { WorkflowListClient } from "./workflow-list-client";
import { notFound } from "next/navigation";
import { visitListSchema } from "@/lib/validators/access";

export async function VisitsWorkspace({ allowed, searchParams, href }: {
  allowed: readonly Role[]; href: string; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireRole(allowed);
  const security = actor.role === "SECURITY";
  const parsed = visitListSchema(security).safeParse(await searchParams);
  if (!parsed.success) notFound();
  const { page, ...filters } = parsed.data;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value && (!security || key === "q")) params.set(key, value);
  }
  return <WorkflowListClient type="visits" page={page} href={href} query={params.toString()} role={actor.role} viewerId={actor.id} />;
}
