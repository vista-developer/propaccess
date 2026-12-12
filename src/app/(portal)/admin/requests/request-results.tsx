import { Building2, CalendarClock, Paperclip } from "lucide-react";
import { VisitPass } from "@/components/shared/visit-pass";
import type { RequestRow } from "@/components/shared/access-request-row";
import { RequestStatusBadge } from "@/components/shared/request-status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format-date";
import { checkInOpensAt } from "@/lib/services/access-policy";
import { DecisionDialog } from "./decision-dialog";
import { RescheduleDialog } from "./reschedule-dialog";
import { VisitDialog } from "../visits/visit-dialog";

const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", day: "numeric", month: "short", year: "numeric" });
const time = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dubai", hour: "numeric", minute: "2-digit" });

export function RequestResults({ rows, visits, canDecide, canManageVisits, canReschedule }: {
  rows: RequestRow[]; visits: boolean; canDecide: boolean; canManageVisits: boolean; canReschedule: boolean;
}) {
  const ownerView = !visits && !canDecide;
  const showActions = visits ? canManageVisits : canDecide || rows.some(row => row.passPin);
  return (
    <div className="min-w-0 lg:overflow-hidden lg:rounded-xl lg:border lg:bg-card">
      <Table aria-label={visits ? "Visits" : "Access requests"} className="block lg:table lg:min-w-[58rem]">
        <TableHeader className="sr-only bg-muted/50 lg:not-sr-only">
          <TableRow>
            <TableHead className="pl-4">Property</TableHead>
            <TableHead>Visitor</TableHead>
            <TableHead>{visits ? "Scheduled" : "Visit"}</TableHead>
            {visits && <TableHead>Check-in</TableHead>}
            <TableHead>{visits ? "Purpose & outcome" : ownerView ? "Purpose" : "Purpose & files"}</TableHead>
            <TableHead>Status</TableHead>
            {showActions && <TableHead className="pr-4 text-right">{ownerView ? "Visit pass" : "Actions"}</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody className="grid grid-cols-1 gap-4 lg:table-row-group">
          {rows.map(request => {
            const start = new Date(request.startAt);
            const end = new Date(request.endAt);
            const sameDay = day.format(start) === day.format(end);
            return (
              <TableRow key={request.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 bg-card hover:bg-card max-lg:border max-lg:p-4 max-lg:last:border-b lg:table-row lg:hover:bg-muted/30 [&>td]:min-w-0 [&>td]:whitespace-normal [&>td]:[overflow-wrap:anywhere] max-lg:[&>td]:p-0">
                <TableCell className="col-start-1 row-start-1 lg:max-w-48 lg:pl-4">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-10 shrink-0 place-items-center bg-primary/10 text-primary max-[360px]:hidden lg:hidden">
                      <Building2 aria-hidden className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold max-lg:text-base">{request.property.building}</p>
                      <p className="text-xs text-muted-foreground max-lg:text-sm">Unit {request.property.unitNo}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="col-span-2 lg:max-w-52">
                  <div className="max-lg:grid max-lg:grid-cols-2 max-lg:gap-3">
                    <div>
                      <p className="mb-1 text-xs text-muted-foreground lg:hidden">Visitor</p>
                      <p className="font-medium">{request.visitorName}</p>
                      {request.visitorPhone && <p className="tabular-nums text-muted-foreground max-lg:text-xs">{request.visitorPhone}</p>}
                    </div>
                    <p className="max-lg:font-medium lg:mt-1 lg:text-xs lg:text-muted-foreground">
                      <span className="max-lg:mb-1 max-lg:block max-lg:text-xs max-lg:font-normal max-lg:text-muted-foreground">Requested by</span>{" "}
                      {request.requestedBy.name}
                    </p>
                  </div>
                </TableCell>
                <TableCell className="col-span-2 row-start-2 lg:min-w-44">
                  <div className="flex items-center gap-3 max-lg:bg-muted max-lg:px-3 max-lg:py-2.5">
                    <CalendarClock aria-hidden className="size-5 shrink-0 text-muted-foreground lg:hidden" />
                    <div>
                      <p className="font-medium">{day.format(start)}</p>
                      <p className="tabular-nums lg:text-xs lg:text-muted-foreground">{time.format(start)} &ndash; {!sameDay && day.format(end) + " "}{time.format(end)}</p>
                    </div>
                    <span className="ml-auto text-xs text-muted-foreground lg:hidden">Dubai</span>
                  </div>
                  {canReschedule && !request.visit && (request.status === "PENDING" || request.status === "APPROVED") &&
                    <RescheduleDialog request={request} />}
                  {!visits && request.visit && <div className="mt-2 text-xs text-muted-foreground">
                    <p>Checked in {formatDateTime(request.visit.checkInAt)}</p>
                    {request.visit.checkOutAt && <p>Checked out {formatDateTime(request.visit.checkOutAt)}</p>}
                  </div>}
                </TableCell>
                {visits && <TableCell className="col-span-2 tabular-nums lg:min-w-36">
                  {request.visit ? (
                    <div className="grid gap-1">
                      <p className="flex flex-wrap items-baseline justify-between gap-x-2 font-semibold text-status-checked-in lg:block">
                        <span className="text-xs font-medium text-muted-foreground lg:hidden">Checked in</span>
                        <time dateTime={new Date(request.visit.checkInAt).toISOString()}>{formatDateTime(request.visit.checkInAt)}</time>
                      </p>
                      {request.visit.checkOutAt && <p className="flex flex-wrap justify-between gap-x-2 text-xs text-muted-foreground">
                        <span>Checked out</span> <span>{formatDateTime(request.visit.checkOutAt)}</span>
                      </p>}
                    </div>
                  ) : (
                    <p className="flex flex-wrap justify-between gap-x-2 text-xs text-muted-foreground lg:grid lg:gap-1">
                      <span>Check-in opens</span>
                      <span className="font-medium text-foreground">{formatDateTime(checkInOpensAt(start))}</span>
                    </p>
                  )}
                </TableCell>}
                <TableCell className="col-span-2 lg:max-w-64">
                  <p><span className="mr-2 text-xs text-muted-foreground lg:hidden">Purpose</span>{request.purpose}</p>
                  {request.visit?.outcome && <p className="mt-1 text-xs text-muted-foreground">Outcome: {request.visit.outcome}</p>}
                  {request.decisionReason && <p className="mt-1 text-xs text-muted-foreground">Decision: {request.decisionReason}</p>}
                  {canDecide && request.documents.map(doc => (
                    <a key={doc.id} href={"/api/documents/" + doc.id} className="mt-2 flex items-center gap-1.5 text-xs text-primary hover:underline max-lg:min-h-9 max-lg:border max-lg:px-2.5 max-lg:py-1.5 max-lg:font-medium">
                      <Paperclip aria-hidden className="size-3.5 shrink-0" />
                      <span className="min-w-0">{doc.label}{doc.fileName && " · " + doc.fileName}</span>
                    </a>
                  ))}
                </TableCell>
                <TableCell className="col-start-2 row-start-1 self-center justify-self-end lg:whitespace-nowrap">
                  <RequestStatusBadge status={request.status} />
                </TableCell>
                {showActions && <TableCell className="col-span-2 empty:hidden lg:pr-4 lg:empty:table-cell">
                  {visits ? (
                    (request.status === "APPROVED" || request.status === "CHECKED_IN") &&
                    <div className="flex justify-end max-lg:border-t max-lg:pt-3 max-lg:[&>button]:h-11 max-lg:[&>button]:w-full">
                      <VisitDialog requestId={request.id} visitorName={request.visitorName} mode={request.status === "APPROVED" ? "in" : "out"} />
                    </div>
                  ) : canDecide && request.status === "PENDING" ? (
                    <div className="flex flex-wrap justify-end gap-2 max-lg:border-t max-lg:pt-3 max-lg:[&>button]:h-11 max-lg:[&>button]:flex-1 max-lg:[&>button]:px-2 max-lg:[&>button]:tracking-normal max-lg:[&>button]:normal-case">
                      <DecisionDialog key={String(request.updatedAt)} requestId={request.id} visitorName={request.visitorName} updatedAt={request.updatedAt} />
                    </div>
                  ) : request.passPin ? (
                    <div className="flex items-center gap-2 max-lg:border-t max-lg:pt-3 lg:justify-end">
                      <VisitPass request={request} />
                    </div>
                  ) : null}
                </TableCell>}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
