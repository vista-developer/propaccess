import { Suspense } from "react";
import PortalPageSkeleton from "../../loading";
import { notFound } from "next/navigation";
import { AccessRequestForm } from "@/components/shared/access-request-form";
import { requireRole } from "@/lib/auth/session";
import { availableRequestProperties } from "@/lib/services/access";
import { defaultRequestStart } from "@/lib/request-schedule";
import { WorkflowListClient } from "../../workflow-list-client";
import { requestListSchema } from "@/lib/validators/access";

export default function OwnerRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PageContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const owner = await requireRole(["OWNER"]);
  const parsed = requestListSchema.safeParse(await searchParams);
  if (!parsed.success) notFound();
  const query = parsed.data;
  if (query.new === "1") {
    const properties = await availableRequestProperties(owner);
    return properties.length ? <AccessRequestForm properties={properties} initialStart={defaultRequestStart(new Date())} cancelHref="/owner/requests" />
      : <p className="text-sm text-muted-foreground">No active properties are available for requests.</p>;
  }
  const { page, ...filters } = query;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  return <WorkflowListClient type="requests" page={page} href="/owner/requests" query={params.toString()} role={owner.role} />;
}
