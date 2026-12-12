import { Suspense } from "react";
import PortalPageSkeleton from "../../loading";
import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { listParams } from "@/lib/validators/auth";
import { registryForm, registryRoles } from "@/lib/services/registration";
import { registryKindSchema, registryQuerySchema } from "@/lib/validators/registration";
import { saveRegistryRecord } from "./actions";
import { RegistrationForm } from "./registration-form";
import { RegistryClient } from "./registry-client";

type Props = { params: Promise<{ collection: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function RegistryPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PageContent({ params, searchParams }: Props) {
  const collection = registryKindSchema.safeParse((await params).collection);
  if (!collection.success) notFound();
  const kind = collection.data;
  await requireRole(registryRoles);
  const result = registryQuerySchema(kind).safeParse(await searchParams);
  if (!result.success) notFound();
  const query = result.data;
  if (query.edit || query.new) {
    const { record, categories, owners } = await registryForm(kind, query.edit);
    if (query.edit && !record) notFound();
    if (kind === "properties" && !query.edit && !owners.length) redirect("/admin/owners?new=1");
    return <RegistrationForm key={record?.id ?? kind} kind={kind} record={record ?? undefined} categories={categories} owners={owners} action={saveRegistryRecord.bind(null, kind, record?.id)} />;
  }
  return <RegistryClient kind={kind} {...listParams(query)} />;
}
