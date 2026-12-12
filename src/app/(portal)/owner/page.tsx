import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { listParams } from "@/lib/validators/auth";
import { ownerPropertyListSchema } from "@/lib/validators/registration";
import PortalPageSkeleton from "../loading";
import { OwnerPropertiesClient } from "./properties-client";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function OwnerPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PageContent({ searchParams }: Props) {
  const owner = await requireRole(["OWNER"]);
  const parsed = ownerPropertyListSchema.safeParse(await searchParams);
  if (!parsed.success) notFound();
  return <OwnerPropertiesClient viewerId={owner.id} {...listParams(parsed.data)} />;
}
