import { Suspense } from "react";
import PortalPageSkeleton from "../../../loading";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { findManagedUser } from "@/lib/services/users";
import { userIdSchema } from "@/lib/validators/auth";
import { UserForm } from "../user-form";

type Props = { params: Promise<{ id: string }> };

export default function EditUserPage({ params }: Props) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent params={params} />
    </Suspense>
  );
}

async function PageContent({ params }: Props) {
  const actor = await requireRole(["SUPER_ADMIN"]);
  const id = userIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const user = await findManagedUser(id.data);
  if (!user) notFound();

  return (
    <Card size="sm" className="max-w-xl">
      <CardContent><UserForm user={user} self={user.id === actor.id} /></CardContent>
    </Card>
  );
}
