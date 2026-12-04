import { PortalOverview } from "../portal-overview";
import { Suspense } from "react";
import PortalPageSkeleton from "../loading";

export default function AgentPage() {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PortalOverview roles={["AGENT"]} />
    </Suspense>
  );
}
