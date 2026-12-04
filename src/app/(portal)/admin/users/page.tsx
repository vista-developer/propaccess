import { Suspense } from "react";
import PortalPageSkeleton from "../../loading";
import { requireRole } from "@/lib/auth/session";
import { userSearchSchema } from "@/lib/validators/auth";
import { UsersClient } from "./users-client";

export default function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PageContent({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireRole(["SUPER_ADMIN"]);
  const result = userSearchSchema.safeParse(await searchParams);
  const { q, page } = result.success ? result.data : { q: "", page: 1 };
  return <UsersClient q={q} page={page} />;
}
