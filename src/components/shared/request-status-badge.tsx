import { Badge } from "@/components/ui/badge";
import { requestStatusLabels } from "@/lib/validators/access";

type Status = keyof typeof requestStatusLabels;

const statusStyles = {
  APPROVED: "text-status-approved bg-status-approved/10",
  PENDING: "text-status-pending bg-status-pending/10",
  REJECTED: "text-status-rejected bg-status-rejected/10",
  CHECKED_IN: "text-status-checked-in bg-status-checked-in/10",
  COMPLETED: "text-status-completed bg-status-completed/10",
  CANCELLED: "text-status-cancelled bg-status-cancelled/10",
  EXPIRED: "text-status-expired bg-status-expired/10",
} satisfies Record<Status, string>;

export function RequestStatusBadge({ status }: { status: Status }) {
  return (
    <Badge className={`px-2.5 py-1 text-xs tracking-normal normal-case ${statusStyles[status]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {requestStatusLabels[status]}
    </Badge>
  );
}
