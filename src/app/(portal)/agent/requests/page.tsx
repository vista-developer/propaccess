import { Suspense } from "react";
import PortalPageSkeleton from "../../loading";
import { notFound } from "next/navigation";
import { AccessRequestForm } from "@/components/shared/access-request-form";
import { requireRole } from "@/lib/auth/session";
import { availableRequestProperties } from "@/lib/services/access";
import { defaultRequestStart } from "@/lib/request-schedule";
import { WorkflowListClient } from "../../workflow-list-client";
import { agentRequestQuerySchema } from "@/lib/validators/access";

export default function AgentRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PageContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const agent = await requireRole(["AGENT"]);
  const parsed = agentRequestQuerySchema.safeParse(await searchParams);
  if (!parsed.success) notFound();
  const query = parsed.data;
  if (query.new === "1") {
    const properties = await availableRequestProperties(agent);
    return properties.length ? <AccessRequestForm properties={properties} initialStart={defaultRequestStart(new Date())} cancelHref="/agent/requests" />
      : <p className="text-sm text-muted-foreground">No active properties are available for requests.</p>;
  }
  return <WorkflowListClient type="requests" page={query.page} href="/agent/requests" role={agent.role} />;
}
