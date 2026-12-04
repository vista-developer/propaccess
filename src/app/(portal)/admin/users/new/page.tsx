import { Suspense } from "react";
import PortalPageSkeleton from "../../../loading";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { UserForm } from "../user-form";

export default function NewUserPage() {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent />
    </Suspense>
  );
}

async function PageContent() {
  await requireRole(["SUPER_ADMIN"]);
  return (
    <Card size="sm" className="max-w-xl">
      <CardContent><UserForm /></CardContent>
    </Card>
  );
}
