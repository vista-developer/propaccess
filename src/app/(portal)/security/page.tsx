import { PortalOverview } from "../portal-overview";
import { Suspense } from "react";
import PortalPageSkeleton from "../loading";

export default function SecurityPage() {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PortalOverview roles={["SECURITY"]} />
    </Suspense>
  );
}
