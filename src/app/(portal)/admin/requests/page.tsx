import { Suspense } from "react";
import PortalPageSkeleton from "../../loading";
import { AccessRequestForm } from "@/components/shared/access-request-form";
import { requireRole } from "@/lib/auth/session";
import { availableRequestProperties } from "@/lib/services/access";
import { agentRequestQuerySchema } from "@/lib/validators/access";
import { notFound } from "next/navigation";
import { WorkflowListClient } from "../../workflow-list-client";

export default function StaffRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PageContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireRole(["STAFF", "SUPER_ADMIN"]);
  const query = agentRequestQuerySchema.safeParse(await searchParams);
  if (!query.success) notFound();
  if (query.data.new === "1") {
    if (actor.role !== "SUPER_ADMIN") notFound();
    const properties = await availableRequestProperties(actor);
    return properties.length ? <AccessRequestForm properties={properties} cancelHref="/admin/requests" />
      : <p className="text-sm text-muted-foreground">No active properties are available for requests.</p>;
  }
  return <WorkflowListClient type="requests" page={query.data.page} href="/admin/requests" canCreate={actor.role === "SUPER_ADMIN"} canDecide showRequester />;
}
