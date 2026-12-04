import { Badge } from "@/components/ui/badge";
import { requestStatusLabels } from "@/lib/validators/access";

export function RequestStatusBadge({ status }: { status: keyof typeof requestStatusLabels }) {
  const variant = status === "REJECTED" || status === "CANCELLED" ? "destructive"
    : status === "PENDING" || status === "EXPIRED" ? "secondary" : "default";
  return <Badge variant={variant}>{requestStatusLabels[status]}</Badge>;
}
