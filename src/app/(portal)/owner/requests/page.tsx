import { Suspense } from "react";
import PortalPageSkeleton from "../../loading";
import { notFound } from "next/navigation";
import { AccessRequestForm } from "@/components/shared/access-request-form";
import { requireRole } from "@/lib/auth/session";
import { availableRequestProperties } from "@/lib/services/access";
import { WorkflowListClient } from "../../workflow-list-client";
import { agentRequestQuerySchema } from "@/lib/validators/access";

export default function OwnerRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PageContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const owner = await requireRole(["OWNER"]);
  const parsed = agentRequestQuerySchema.safeParse(await searchParams);
  if (!parsed.success) notFound();
  const query = parsed.data;
  if (query.new === "1") {
    const properties = await availableRequestProperties(owner);
    return properties.length ? <AccessRequestForm properties={properties} cancelHref="/owner/requests" />
      : <p className="text-sm text-muted-foreground">No active properties are available for requests.</p>;
  }
  return <WorkflowListClient type="requests" page={query.page} href="/owner/requests" canCreate showRequester />;
}
