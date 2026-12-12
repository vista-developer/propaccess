"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Plus, UserPlus } from "lucide-react";
import { ListToolbar } from "@/components/shared/list-toolbar";
import { PageNav } from "@/components/shared/page-nav";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { roleLabels } from "@/lib/auth/roles";
import { propertyFilters, statusFilter } from "@/components/shared/registry-filters";
import { useRegistryQuery, type RegistryQuery } from "@/store/registry-api";
import { RegistrationList } from "./registration-list";

const filters = {
  owners: [statusFilter, { key: "assignment", label: "Properties", options: { ALL: "All owners", WITH: "With properties", WITHOUT: "Without properties" } }],
  properties: propertyFilters,
  users: [statusFilter, { key: "role", label: "Role", options: { ALL: "All roles", ...roleLabels } }],
};

export function RegistryClient({ kind, query, page }: RegistryQuery) {
  const { currentData, isFetching, isError, refetch } = useRegistryQuery({ kind, query, page }, { refetchOnMountOrArgChange: true });
  const sending = currentData?.rows.some(row => "welcome" in row && row.welcome === "SENDING");
  useEffect(() => {
    if (!sending) return;
    const timer = setInterval(() => { void refetch(); }, 3000);
    return () => clearInterval(timer);
  }, [sending, refetch]);

  const path = "/admin/" + kind;
  const noun = kind === "properties" ? "property" : kind === "owners" ? "owner" : "user";
  const filterKey = new URLSearchParams(query);
  filterKey.delete("q");
  const needsOwner = currentData?.canRegister === false;
  const create = needsOwner ? "/admin/owners?new=1" : kind === "users" ? path + "/new" : path + "?new=1";

  return <div className="grid min-w-0 grid-cols-1 gap-3">
    <ListToolbar key={kind + filterKey.toString()} query={query} path={path} total={currentData?.total}
      noun={noun} plural={kind} fileName={kind} exportPath={`/api/workspace/${kind}-export`}
      fields={filters[kind]}>
      <Link href={create} className={buttonVariants({ className: "px-4" })}>
        {kind === "users" ? <><UserPlus aria-hidden /> Add user</> : <><Plus aria-hidden /><span><span className="lg:hidden">Add</span><span className="max-lg:hidden">Register</span> {needsOwner ? "owner" : noun}</span></>}
      </Link>
    </ListToolbar>
    {isError && <div role="alert" className="grid justify-items-start gap-3">
      <p>Could not load {kind}.</p><Button variant="outline" onClick={() => refetch()}>Try again</Button>
    </div>}
    {!currentData && !isError && <Skeleton className="h-28 w-full" aria-label={`Loading ${kind}`} />}
    {currentData && <div aria-busy={isFetching} className="grid min-w-0 grid-cols-1 gap-4">
      {currentData.rows.length ? <RegistrationList kind={kind} rows={currentData.rows} refresh={refetch} /> :
        <p className="text-sm text-muted-foreground">{needsOwner ? "Register an owner before adding a property."
          : query ? `No matching ${kind}. Try removing a filter.` : `No ${kind} on this page.`}</p>}
      <PageNav href={query ? path + "?" + query : path} page={page} hasNext={currentData.hasNext} />
    </div>}
  </div>;
}
