import { Suspense } from "react";
import PortalPageSkeleton from "../../../loading";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { registryIdSchema } from "@/lib/validators/registration";
import { workflowPageSchema } from "@/lib/validators/access";
import { OwnerPropertyClient } from "./property-client";

export default function OwnerPropertyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PageContent({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole(["OWNER"]);
  const query = workflowPageSchema.safeParse(await searchParams);
  if (!query.success) notFound();
  const id = registryIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  return <OwnerPropertyClient id={id.data} page={query.data.page} />;
}
