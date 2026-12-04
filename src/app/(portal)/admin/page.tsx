import { PortalOverview } from "../portal-overview";
import { Suspense } from "react";
import PortalPageSkeleton from "../loading";

export default function AdminPage() {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PortalOverview roles={["SUPER_ADMIN", "STAFF"]} />
    </Suspense>
  );
}
