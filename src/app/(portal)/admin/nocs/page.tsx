import { Suspense } from "react";
import { notFound } from "next/navigation";
import { nocEnabled } from "@/lib/features";
import { requireRole } from "@/lib/auth/session";
import { nocReviewRoles } from "@/lib/services/nocs";
import { nocQuerySchema } from "@/lib/validators/noc";
import PortalPageSkeleton from "../../loading";
import { NocWorkspace } from "../../noc-workspace";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function StaffNocsPage({ searchParams }: Props) {
  if (!nocEnabled) notFound();
  return <Suspense fallback={<PortalPageSkeleton />}><StaffNocsContent searchParams={searchParams} /></Suspense>;
}

async function StaffNocsContent({ searchParams }: Props) {
  await requireRole(nocReviewRoles);
  const query = nocQuerySchema.safeParse(await searchParams);
  if (!query.success) notFound();
  return <NocWorkspace {...query.data} review />;
}
