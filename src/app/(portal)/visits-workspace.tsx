import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/roles";
import { WorkflowListClient } from "./workflow-list-client";

export async function VisitsWorkspace({ allowed, page, href }: { allowed: readonly Role[]; page: number; href: string }) {
  await requireRole(allowed);
  return <WorkflowListClient type="visits" page={page} href={href} showRequester />;
}
