import { Suspense } from "react";
import { notFound } from "next/navigation";
import { nocEnabled } from "@/lib/features";
import { requireRole } from "@/lib/auth/session";
import { nocQuerySchema } from "@/lib/validators/noc";
import PortalPageSkeleton from "../../loading";
import { NocWorkspace } from "../../noc-workspace";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function OwnerNocsPage({ searchParams }: Props) {
  if (!nocEnabled) notFound();
  return <Suspense fallback={<PortalPageSkeleton />}><OwnerNocsContent searchParams={searchParams} /></Suspense>;
}

async function OwnerNocsContent({ searchParams }: Props) {
  await requireRole(["OWNER"]);
  const query = nocQuerySchema.safeParse(await searchParams);
  if (!query.success) notFound();
  return <NocWorkspace {...query.data} />;
}
