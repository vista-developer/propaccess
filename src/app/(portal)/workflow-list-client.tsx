"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { AccessRequestRow } from "@/components/shared/access-request-row";
import { PageNav } from "@/components/shared/page-nav";
import { buttonVariants, Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkflowQuery } from "@/store/registry-api";
import { DecisionDialog } from "./admin/requests/decision-dialog";
import { VisitDialog } from "./admin/visits/visit-dialog";

export function WorkflowListClient({ type, page, href, canCreate, canDecide, showRequester }: {
  type: "requests" | "visits"; page: number; href: string; canCreate?: boolean; canDecide?: boolean; showRequester?: boolean;
}) {
  const { currentData, isError, refetch } = useWorkflowQuery({ type, page }, { refetchOnMountOrArgChange: true });
  return <div className="grid gap-3">
    {canCreate && <Link href={`${href}?new=1`} className={buttonVariants({ size: "lg", className: "justify-self-start" })}><Plus aria-hidden="true" /> New request</Link>}
    {!currentData && !isError && <div role="status" aria-label={`Loading ${type}`}><Skeleton className="h-28 w-full" /></div>}
    {isError && <div role="alert" className="grid justify-items-start gap-3"><p>Could not load {type}.</p><Button variant="outline" onClick={() => refetch()}>Try again</Button></div>}
    {currentData && (currentData.rows.length ? currentData.rows.map((request) => <AccessRequestRow key={request.id} request={request} showRequester={showRequester}
      actions={type === "requests" && canDecide && request.status === "PENDING" ? <DecisionDialog requestId={request.id} visitorName={request.visitorName} />
        : type === "visits" && request.status === "APPROVED" ? <VisitDialog requestId={request.id} visitorName={request.visitorName} mode="in" />
          : type === "visits" && request.status === "CHECKED_IN" ? <VisitDialog requestId={request.id} visitorName={request.visitorName} mode="out" /> : undefined} />)
      : <p className="text-sm text-muted-foreground">No {type} on this page.</p>)}
    {currentData && <PageNav href={href} page={page} hasNext={currentData.hasNext} />}
  </div>;
}
