import { Suspense } from "react";
import PortalPageSkeleton from "../../loading";
import { AccessRequestForm } from "@/components/shared/access-request-form";
import { requireRole } from "@/lib/auth/session";
import { availableRequestProperties } from "@/lib/services/access";
import { defaultRequestStart } from "@/lib/request-schedule";
import { requestListSchema } from "@/lib/validators/access";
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
  const query = requestListSchema.safeParse(await searchParams);
  if (!query.success) notFound();
  if (query.data.new === "1") {
    if (actor.role !== "SUPER_ADMIN") notFound();
    const properties = await availableRequestProperties(actor);
    return properties.length ? <AccessRequestForm properties={properties} initialStart={defaultRequestStart(new Date())} cancelHref="/admin/requests" />
      : <p className="text-sm text-muted-foreground">No active properties are available for requests.</p>;
  }
  const { page, ...filters } = query.data;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  return <WorkflowListClient type="requests" query={params.toString()} page={page} href="/admin/requests" role={actor.role} />;
}
