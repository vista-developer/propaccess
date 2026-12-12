"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { AccessRequestRow } from "@/components/shared/access-request-row";
import { PageNav } from "@/components/shared/page-nav";
import { buttonVariants, Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import type { Role } from "@/lib/auth/roles";
import { useWorkflowQuery } from "@/store/registry-api";
import { RequestToolbar } from "./admin/requests/request-toolbar";
import { RequestResults } from "./admin/requests/request-results";
import { VisitDialog } from "./admin/visits/visit-dialog";

export function WorkflowListClient({ type, page, href, query = "", role, viewerId }: {
  type: "requests" | "visits"; page: number; href: string; query?: string; role: Role; viewerId?: string;
}) {
  const visits = type === "visits";
  const staff = role === "STAFF" || role === "SUPER_ADMIN";
  const security = visits && role === "SECURITY";
  const canManageVisits = visits && (staff || security);
  const canCreate = !visits && (role === "OWNER" || role === "AGENT" || role === "SUPER_ADMIN");
  const useTable = role !== "AGENT";
  const { currentData, isError, refetch } = useWorkflowQuery({ type, page, query, viewerId }, {
    refetchOnMountOrArgChange: true,
    pollingInterval: 30_000,
  });
  const filterKey = new URLSearchParams(query);
  filterKey.delete("q");
  return <div className="grid min-w-0 grid-cols-1 gap-3">
    {canManageVisits && <Toaster position="top-center" richColors />}
    {useTable ? <RequestToolbar key={filterKey.toString()} path={href} visits={visits} security={security}
      query={query} total={currentData?.total} canCreate={canCreate} canExport={staff} canManageVisits={canManageVisits} />
      : canCreate && <Link href={`${href}?new=1`} className={buttonVariants({ size: "lg", className: "justify-self-start" })}><Plus aria-hidden="true" /> New request</Link>}
    {!currentData && !isError && <div role="status" aria-label={`Loading ${type}`}><Skeleton className="h-28 w-full" /></div>}
    {isError && <div role="alert" className="grid justify-items-start gap-3"><p>Could not load {type}.</p><Button variant="outline" onClick={() => refetch()}>Try again</Button></div>}
    {currentData && (currentData.rows.length
      ? useTable ? <RequestResults rows={currentData.rows} visits={visits} canDecide={!visits && staff}
          canReschedule={!visits && role === "SUPER_ADMIN"} canManageVisits={canManageVisits} />
        : currentData.rows.map(request => <AccessRequestRow key={request.id} request={request} />)
      : <p className="text-sm text-muted-foreground">{!query ? `No ${type} on this page.` : security ? "No visits match your search." : `No matching ${type}. Try removing a filter.`}</p>)}
    {currentData && <PageNav href={query ? href + "?" + query : href} page={page} hasNext={currentData.hasNext} />}
    {security && <div className="pb-[env(safe-area-inset-bottom)] lg:pb-20">
      <footer className="fixed inset-x-0 bottom-0 z-40 border-t bg-background px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md [&>button]:h-12 [&>button]:w-full [&>button]:text-sm [&>button]:tracking-normal [&>button]:normal-case [&>button>svg]:size-5">
          <VisitDialog mode="lookup" />
        </div>
      </footer>
    </div>}
  </div>;
}
