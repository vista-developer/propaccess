import { Suspense } from "react";
import PortalPageSkeleton from "../../loading";
import { VisitsWorkspace } from "../../visits-workspace";
import { notFound } from "next/navigation";
import { workflowPageSchema } from "@/lib/validators/access";

export default function SecurityVisitsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PageContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = workflowPageSchema.safeParse(await searchParams);
  if (!query.success) notFound();
  return <VisitsWorkspace allowed={["SECURITY"]} page={query.data.page} href="/security/visits" />;
}
