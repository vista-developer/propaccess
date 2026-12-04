import type { ReactNode } from "react";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { ListedDocument } from "@/components/shared/document-uploader";
import { formatDateTime } from "@/lib/format-date";
import type { nocStatuses } from "@/lib/validators/noc";

type Status = (typeof nocStatuses)[number];
const badges = {
  PENDING: { label: "Pending", variant: "secondary" },
  APPROVED: { label: "Approved", variant: "default" },
  REJECTED: { label: "Rejected", variant: "destructive" },
} as const;

export type NocRow = {
  id: string;
  type: string;
  details: string;
  status: Status;
  createdAt: Date | string;
  reviewNotes: string | null;
  property: { building: string; unitNo: string };
  owner: { user: { name: string } };
  documents: ListedDocument[];
};

export function NocList({ rows, review, actions }: { rows: NocRow[]; review: boolean; actions?: (row: NocRow) => ReactNode }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">No NOC requests on this page.</p>;
  return (
    <div className="grid gap-3">
      {rows.map((row) => (
        <Card key={row.id} size="sm">
          <CardContent className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
            <div className="grid min-w-0 gap-2 text-sm break-words">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-semibold">{row.type}</h2>
                <Badge variant={badges[row.status].variant}>{badges[row.status].label}</Badge>
              </div>
              <p className="text-muted-foreground">
                {row.property.building} · Unit {row.property.unitNo}{review && ` · ${row.owner.user.name}`}
              </p>
              <p className="text-muted-foreground">Submitted {formatDateTime(row.createdAt)} (Dubai)</p>
              <p className="whitespace-pre-wrap">{row.details}</p>
              {row.reviewNotes && <p className="whitespace-pre-wrap text-muted-foreground">Review notes: {row.reviewNotes}</p>}
              {row.documents.length > 0 && (
                <div className="flex flex-wrap gap-x-4">
                  {row.documents.map((document) => (
                    <a key={document.id} href={`/api/documents/${document.id}`} className="inline-flex min-h-11 min-w-0 items-center gap-2 text-primary underline underline-offset-4">
                      <Download className="size-4 shrink-0" aria-hidden="true" />
                      <span>{document.label || document.fileName || document.categoryLabel}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
            {actions?.(row)}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
