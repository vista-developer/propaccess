import { Badge } from "@/components/ui/badge";
import { statusLabels } from "@/lib/validators/registration";

export function RegistrationStatusBadge({ status }: { status: keyof typeof statusLabels }) {
  const color = status === "ACTIVE"
    ? "bg-status-approved/10 text-status-approved"
    : "bg-status-cancelled/10 text-status-cancelled";
  return (
    <Badge className={`px-2.5 py-1 text-xs tracking-normal normal-case ${color}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {statusLabels[status]}
    </Badge>
  );
}
