"use client";

import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { ListToolbar } from "@/components/shared/list-toolbar";
import { buttonVariants } from "@/components/ui/button";
import { requestStatusLabels, visitStatuses } from "@/lib/validators/access";
import { VisitDialog } from "../visits/visit-dialog";

export function RequestToolbar({ query, total, canCreate, canExport, path, visits, security, canManageVisits }: {
  canManageVisits: boolean;
  query: string; total?: number; canCreate: boolean; canExport: boolean; path: string; visits: boolean; security: boolean;
}) {
  const noun = visits ? "visit" : "request";
  if (!visits && new URLSearchParams(query).has("requestId")) {
    return <Link href={path} className={buttonVariants({ variant: "outline", className: "justify-self-start" })}>
      <ArrowLeft aria-hidden /> All requests
    </Link>;
  }
  const statuses: Record<string, string> = {
    ALL: "All statuses",
    ...(visits ? Object.fromEntries(visitStatuses(security).map(key => [key, requestStatusLabels[key]])) : requestStatusLabels),
  };
  return <ListToolbar query={query} total={total} path={path} noun={noun}
    placeholder={visits ? "Search visits" : "Search access requests"}
    exportPath={canExport ? `/api/workspace/${noun}s-export` : undefined}
    fileName={visits ? "visits" : "access-requests"}
    fields={security ? [] : [
      { key: "status", label: "Status", options: statuses },
      { key: "building", label: "Building", placeholder: "All buildings" },
      { key: "from", label: "Visit from", type: "date" },
      { key: "to", label: "Visit to", type: "date" },
    ]}>
    {canManageVisits && !security && <VisitDialog mode="lookup" />}
    {canCreate && <Link href={path + "?new=1"} className={buttonVariants()}><Plus /> New request</Link>}
  </ListToolbar>;
}
