"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useRef } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { roleLabels, type Role } from "@/lib/auth/roles";
import { nocEnabled } from "@/lib/features";

export function PortalTitle() {
  const pathname = usePathname();
  const query = useSearchParams();
  let title = "Overview";

  if (pathname === "/admin/users/new") title = "Add user";
  else if (pathname.startsWith("/admin/users/")) title = "Edit user";
  else if (pathname === "/admin/users") title = "Users";
  else if (nocEnabled && pathname === "/owner/nocs/new") title = "New NOC request";
  else if (nocEnabled && (pathname === "/owner/nocs" || pathname === "/admin/nocs")) title = "NOC requests";
  else if (["/admin/requests", "/agent/requests", "/owner/requests"].includes(pathname)) title = query.get("new") === "1" ? "New access request" : "Access requests";
  else if (["/admin/visits", "/security", "/security/visits", "/owner/visits"].includes(pathname)) title = "Visits";
  else if (pathname === "/admin/owners") {
    title = query.has("edit") ? "Edit owner" : query.get("new") === "1" ? "Register owner" : "Owners";
  } else if (pathname === "/admin/properties") {
    title = query.has("edit") ? "Edit property" : query.get("new") === "1" ? "Register property" : "Properties";
  } else if (pathname === "/owner/properties/new") title = "Add property";
  else if (pathname.startsWith("/owner/properties/")) title = "Property details";
  else if (pathname === "/owner") title = "My Properties";

  return <h1 className="truncate text-base font-semibold tracking-tight">{title}</h1>;
}

export function PortalAccount({ name, role, signOut }: { name: string; role: Role; signOut: () => Promise<void> }) {
  const form = useRef<HTMLFormElement>(null);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <>
      <form ref={form} action={signOut} hidden />
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Account menu"
          render={<Button size="icon-lg" variant="ghost" className="shrink-0" />}
        >
          <span className="grid size-8 place-items-center bg-primary/10 text-xs font-semibold text-primary">{initials}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          <DropdownMenuGroup>
            <div className="min-w-0 px-3 py-2">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="text-xs text-muted-foreground">{roleLabels[role]}</p>
            </div>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="min-h-11 cursor-pointer" onClick={() => form.current?.requestSubmit()}>
            <LogOut aria-hidden="true" /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
