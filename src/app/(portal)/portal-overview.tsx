import Link from "next/link";
import { ArrowRight, Building2, CalendarCheck2, ClipboardList, ContactRound, UserRound, UsersRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { roleLabels, type Role } from "@/lib/auth/roles";

export async function PortalOverview({ roles }: { roles: readonly Role[] }) {
  const user = await requireRole(roles);
  if (user.role !== "STAFF" && user.role !== "SUPER_ADMIN") {
    const action = user.role === "AGENT" ? { href: "/agent/requests", label: "Access requests", icon: ClipboardList }
      : { href: "/security/visits", label: "Visits", icon: CalendarCheck2 };
    const ActionIcon = action.icon;
    return (
      <Card size="sm" className="max-w-sm">
        <CardContent className="flex items-center gap-4">
          <span className="grid size-10 place-items-center bg-primary/10 text-primary"><UserRound className="size-5" aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 className="break-words font-semibold">{user.name}</h2>
            <Badge variant="secondary">{roleLabels[user.role]}</Badge>
          </div>
          <Link href={action.href} className={buttonVariants({ variant: "outline", size: "lg", className: "ml-auto" })}><ActionIcon aria-hidden="true" /> {action.label}</Link>
        </CardContent>
      </Card>
    );
  }
  const entries = [
    { label: "Access requests", action: "Review requests", href: "/admin/requests", icon: ClipboardList },
    { label: "Visits", action: "Manage visits", href: "/admin/visits", icon: CalendarCheck2 },
    { label: "Owners", action: "Manage owners", href: "/admin/owners", icon: ContactRound },
    { label: "Properties", action: "Manage properties", href: "/admin/properties", icon: Building2 },
    ...(user.role === "SUPER_ADMIN" ? [{ label: "User management", action: "Manage users", href: "/admin/users", icon: UsersRound }] : []),
  ];

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-4">
      {entries.map(({ label, action, href, icon: Icon }) => (
        <Card size="sm" key={href}>
          <CardHeader>
            <span className="mb-2 grid size-10 place-items-center bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true" /></span>
            <CardTitle><h2>{label}</h2></CardTitle>
          </CardHeader>
          <CardContent>
            <Link href={href} className={buttonVariants({ variant: "outline", size: "lg", className: "px-3" })}>
              {action} <ArrowRight aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
