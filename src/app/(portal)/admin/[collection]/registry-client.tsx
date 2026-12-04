"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRegistryQuery } from "@/store/registry-api";
import type { RegistryKind } from "@/lib/validators/registration";
import { RegistrationList } from "./registration-list";

export function RegistryClient({ kind, q, page }: { kind: RegistryKind; q: string; page: number }) {
  const { currentData, isFetching, isError, refetch } = useRegistryQuery({ kind, q, page }, { refetchOnMountOrArgChange: true });
  if (!currentData && isError) return <div role="alert" className="grid justify-items-start gap-4"><p>Could not load {kind}.</p><Button variant="outline" onClick={() => refetch()}>Try again</Button></div>;
  if (!currentData) return <div role="status" aria-label={`Loading ${kind}`} className="grid gap-4"><Skeleton className="h-10 w-36" /><Skeleton className="h-28 w-full" /></div>;
  return <div aria-busy={isFetching}><RegistrationList kind={kind} {...currentData} q={q} page={page} />{isError && <p role="alert" className="mt-4 text-sm text-destructive">Could not refresh {kind}. <button type="button" className="underline" onClick={() => refetch()}>Try again</button></p>}</div>;
}
