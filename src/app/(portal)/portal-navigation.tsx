"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, CalendarCheck2, ClipboardList, ContactRound, FileCheck2, LayoutDashboard, UsersRound } from "lucide-react";
import { roleHome, type Role } from "@/lib/auth/roles";
import { nocEnabled } from "@/lib/features";
import { cn } from "@/lib/utils";
import { usePrefetch } from "@/store/registry-api";

export function PortalNavigation({ role, viewerId }: { role: Exclude<Role, "SECURITY">; viewerId: string }) {
  const pathname = usePathname();
  const prefetchRegistry = usePrefetch("registry");
  const prefetchWorkflow = usePrefetch("workflow");
  const prefetchProperties = usePrefetch("ownerProperties");
  const prefetchNocs = usePrefetch("nocs");
  const prefetch = (href: string) => {
    if (href === "/admin/owners") prefetchRegistry({ kind: "owners", query: "", page: 1 });
    if (href === "/admin/properties") prefetchRegistry({ kind: "properties", query: "", page: 1 });
    if (href.endsWith("/requests")) prefetchWorkflow({ type: "requests", page: 1 });
    if (href.endsWith("/visits")) prefetchWorkflow({ type: "visits", page: 1, query: "", viewerId });
    if (href === "/admin/users") prefetchRegistry({ kind: "users", query: "", page: 1 });
    if (href === "/owner") prefetchProperties({ viewerId, page: 1, query: "" });
    if (nocEnabled && href.endsWith("/nocs")) prefetchNocs({ page: 1 });
  };
  const owner = role === "OWNER";
  const staff = role === "STAFF" || role === "SUPER_ADMIN";
  const home = roleHome[role];
  const links = [
    { href: home, label: owner ? "My Properties" : "Overview", icon: owner ? Building2 : LayoutDashboard, exact: true },
    ...(owner ? [
      { href: "/owner/requests", label: "Requests", icon: ClipboardList, exact: false },
      { href: "/owner/visits", label: "Visits", icon: CalendarCheck2, exact: false },
      ...(nocEnabled ? [{ href: "/owner/nocs", label: "NOCs", icon: FileCheck2, exact: false }] : []),
    ] : []),
    ...(role === "AGENT" ? [{ href: "/agent/requests", label: "Requests", icon: ClipboardList, exact: false }] : []),
    ...(staff ? [
      { href: "/admin/requests", label: "Requests", icon: ClipboardList, exact: false },
      { href: "/admin/visits", label: "Visits", icon: CalendarCheck2, exact: false },
      ...(nocEnabled ? [{ href: "/admin/nocs", label: "NOCs", icon: FileCheck2, exact: false }] : []),
      { href: "/admin/owners", label: "Owners", icon: ContactRound, exact: false },
      { href: "/admin/properties", label: "Properties", icon: Building2, exact: false },
    ] : []),
    ...(role === "SUPER_ADMIN" ? [{ href: "/admin/users", label: "Users", icon: UsersRound, exact: false }] : []),
  ];

  return (
    <nav aria-label="Portal" className="flex gap-1 p-2 lg:flex-col lg:gap-2 lg:px-4">
      {links.map(({ href, label, icon: Icon, exact }) => {
        const active = pathname === href || (!exact && pathname.startsWith(`${href}/`))
          || (owner && href === home && pathname.startsWith("/owner/properties/"));
        return (
          <Link key={href} href={href}
            prefetch={href === "/admin/owners" || href === "/admin/properties" ? true : undefined}
            aria-current={active ? "page" : undefined}
            onMouseEnter={() => prefetch(href)} onFocus={() => prefetch(href)}
            className={cn(
              "flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-center text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-left lg:text-sm",
              active ? "bg-primary text-primary-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}>
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
