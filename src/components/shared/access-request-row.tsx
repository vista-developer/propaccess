import type { ReactNode } from "react";
import { CalendarClock, KeyRound, MapPin, Phone, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format-date";
import type { listAccessRequests } from "@/lib/services/access";
import { RequestStatusBadge } from "./request-status-badge";

export type RequestRow = Awaited<ReturnType<typeof listAccessRequests>>["rows"][number];

export function AccessRequestRow({ request, showRequester = false, actions }: { request: RequestRow; showRequester?: boolean; actions?: ReactNode }) {
  return (
    <Card size="sm"><CardContent className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
      <div className="grid min-w-0 gap-2">
        <div className="flex flex-wrap items-center gap-3"><h2 className="font-semibold">{request.property.building} · Unit {request.property.unitNo}</h2><RequestStatusBadge status={request.status} /></div>
        <p className="flex items-center gap-2 text-sm"><UserRound className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />{request.visitorName}{showRequester && <span className="text-muted-foreground">· {request.requestedBy.name}</span>}</p>
        {request.visitorPhone && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Phone className="size-4 shrink-0" aria-hidden="true" />{request.visitorPhone}</p>}
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarClock className="size-4 shrink-0" aria-hidden="true" />{formatDateTime(request.startAt)} – {formatDateTime(request.endAt)} (Dubai)</p>
        {request.passPin && <p className="flex flex-wrap items-center gap-2 text-sm"><KeyRound className="size-4 text-muted-foreground" aria-hidden="true" />Visit PIN <Badge variant="outline" className="font-mono tabular-nums">{request.passPin}</Badge></p>}
        <p className="flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{request.purpose}</p>
        {request.decisionReason && <p className="text-sm text-muted-foreground">Decision: {request.decisionReason}</p>}
        {request.documents.length > 0 && <div className="flex flex-wrap gap-3">{request.documents.map((document) => <a key={document.id} href={`/api/documents/${document.id}`} className="text-sm text-primary underline underline-offset-4">{document.label}{document.fileName ? ` · ${document.fileName}` : ""}</a>)}</div>}
        {request.visit && <p className="text-sm text-muted-foreground">Checked in {formatDateTime(request.visit.checkInAt)}{request.visit.checkOutAt ? ` · Checked out ${formatDateTime(request.visit.checkOutAt)}` : ""}{request.visit.outcome ? ` · ${request.visit.outcome}` : ""}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 sm:justify-end">{actions}</div>}
    </CardContent></Card>
  );
}
