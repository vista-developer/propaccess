import { Suspense } from "react";
import { notFound } from "next/navigation";
import PortalPageSkeleton from "../../loading";
import { requireRole } from "@/lib/auth/session";
import { listParams, userSearchSchema } from "@/lib/validators/auth";
import { RegistryClient } from "../[collection]/registry-client";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function UsersPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PageContent({ searchParams }: Props) {
  await requireRole(["SUPER_ADMIN"]);
  const result = userSearchSchema.safeParse(await searchParams);
  if (!result.success) notFound();
  return <RegistryClient kind="users" {...listParams(result.data)} />;
}
