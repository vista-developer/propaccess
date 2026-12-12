import Link from "next/link";
import { ClipboardList, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { roleLabels } from "@/lib/auth/roles";
import { AdminDashboard } from "./admin/dashboard";

export async function PortalOverview({ roles }: { roles: readonly ("AGENT" | "STAFF" | "SUPER_ADMIN")[] }) {
  const user = await requireRole(roles);
  if (user.role === "AGENT") {
    return (
      <Card size="sm" className="max-w-sm">
        <CardContent className="flex items-center gap-4">
          <span className="grid size-10 place-items-center bg-primary/10 text-primary"><UserRound className="size-5" aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 className="break-words font-semibold">{user.name}</h2>
            <Badge variant="secondary">{roleLabels[user.role]}</Badge>
          </div>
          <Link href="/agent/requests" className={buttonVariants({ variant: "outline", size: "lg", className: "ml-auto" })}><ClipboardList aria-hidden="true" /> Access requests</Link>
        </CardContent>
      </Card>
    );
  }
  return <AdminDashboard viewerId={user.id} />;
}
