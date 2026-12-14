import { CalendarClock, UserRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format-date";
import type { ownerVisitTimeline } from "@/lib/services/access";
import { roleLabels } from "@/lib/auth/roles";

type Visit = Awaited<ReturnType<typeof ownerVisitTimeline>>["rows"][number];

export function VisitTimeline({ visits }: { visits: Visit[] }) {
  return <Card size="sm"><CardHeader><CardTitle><h2>Visit history</h2></CardTitle></CardHeader><CardContent>
    {visits.length ? <ol className="divide-y">{visits.map((visit) => <li key={visit.id} className="grid gap-1 py-4 first:pt-0 last:pb-0">
      <p className="flex items-center gap-2 font-medium"><UserRound className="size-4 text-primary" aria-hidden="true" />{visit.accessRequest.visitorName}</p>
      {visit.accessRequest.agentCompany && <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{visit.accessRequest.agentCompany}</p>}
      <p className="text-sm text-muted-foreground">Requested by {roleLabels[visit.accessRequest.requestedBy.role]}: {visit.accessRequest.requestedBy.name}</p>
      <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarClock className="size-4" aria-hidden="true" />{formatDateTime(visit.checkInAt)}{visit.checkOutAt ? ` – ${formatDateTime(visit.checkOutAt)}` : " · In progress"}</p>
      {visit.outcome && <p className="text-sm text-muted-foreground">Outcome: {visit.outcome}</p>}
    </li>)}</ol> : <p className="text-sm text-muted-foreground">No visits recorded for this property.</p>}
  </CardContent></Card>;
}
