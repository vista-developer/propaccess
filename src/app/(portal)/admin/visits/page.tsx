import { Suspense } from "react";
import PortalPageSkeleton from "../../loading";
import { VisitsWorkspace } from "../../visits-workspace";

export default function StaffVisitsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <VisitsWorkspace allowed={["STAFF", "SUPER_ADMIN"]} searchParams={searchParams} href="/admin/visits" />
    </Suspense>
  );
}
