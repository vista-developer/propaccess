import { redirect } from "next/navigation";
import { Suspense } from "react";
import { roleHome } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/session";
import PortalPageSkeleton from "../loading";

export default function SecurityPage() {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <SecurityHome />
    </Suspense>
  );
}

async function SecurityHome() {
  await requireRole(["SECURITY"]);
  return redirect(roleHome.SECURITY);
}
