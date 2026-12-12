import { Suspense } from "react";
import PortalPageSkeleton from "../../loading";
import { VisitsWorkspace } from "../../visits-workspace";

export default function SecurityVisitsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <VisitsWorkspace allowed={["SECURITY"]} searchParams={searchParams} href="/security/visits" />
    </Suspense>
  );
}
