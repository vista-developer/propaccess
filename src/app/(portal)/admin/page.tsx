import { PortalOverview } from "../portal-overview";
import { Suspense } from "react";
import PortalPageSkeleton from "../loading";
import { dashboardRoles } from "@/lib/services/dashboard";

export default function AdminPage() {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PortalOverview roles={dashboardRoles} />
    </Suspense>
  );
}
