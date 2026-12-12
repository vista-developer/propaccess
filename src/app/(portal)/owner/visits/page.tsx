import { Suspense } from "react";
import PortalPageSkeleton from "../../loading";
import { VisitsWorkspace } from "../../visits-workspace";

export default function OwnerVisitsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <VisitsWorkspace allowed={["OWNER"]} searchParams={searchParams} href="/owner/visits" />
    </Suspense>
  );
}
