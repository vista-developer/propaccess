import { Suspense } from "react";
import PortalPageSkeleton from "../loading";
import { requireRole } from "@/lib/auth/session";
import { OwnerPropertiesClient } from "./properties-client";

export default function OwnerPage() {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent />
    </Suspense>
  );
}

async function PageContent() {
  await requireRole(["OWNER"]);
  return <OwnerPropertiesClient />;
}
