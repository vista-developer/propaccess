import Link from "next/link";
import { Building2, ContactRound, Pencil, UserRound } from "lucide-react";
import { RegistrationStatusBadge } from "@/components/shared/registration-status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { roleLabels } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import type { RegistryQuery, RegistryResult } from "@/store/registry-api";
import { WelcomeEmailStatus } from "../users/users-client";

const columns = {
  owners: ["Owner", "Phone", "Properties"],
  properties: ["Property", "Type", "Owner"],
  users: ["User", "Role", "Welcome email"],
};

export function RegistrationList({ kind, rows, refresh }: {
  kind: RegistryQuery["kind"]; rows: RegistryResult["rows"]; refresh: () => Promise<unknown>;
}) {
  const Icon = kind === "properties" ? Building2 : kind === "owners" ? ContactRound : UserRound;
  const [title, first, second] = columns[kind];

  return (
    <div className="min-w-0 lg:overflow-hidden lg:border lg:bg-card">
      <Table aria-label={kind} className="block lg:table">
        <TableHeader className="sr-only bg-muted/50 lg:not-sr-only">
          <TableRow>
            <TableHead className="pl-4">{title}</TableHead>
            <TableHead>{first}</TableHead>
            <TableHead>{second}</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="pr-4 text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="grid grid-cols-1 gap-4 lg:table-row-group">
          {rows.map(row => {
            const property = "building" in row;
            const user = "welcome" in row;
            const name = property ? row.building : row.name;
            const subtitle = property ? "Unit " + row.unitNo : row.email;
            const edit = user ? "/admin/users/" + row.id : `/admin/${kind}?edit=${row.id}`;
            return (
              <TableRow key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-card hover:bg-card max-lg:border! max-lg:p-4 lg:table-row lg:hover:bg-muted/30 [&>td]:min-w-0 [&>td]:whitespace-normal [&>td]:[overflow-wrap:anywhere] max-lg:[&>td]:p-0">
                <TableCell className="col-start-1 row-start-1 lg:max-w-64 lg:pl-4">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-10 shrink-0 place-items-center bg-primary/10 text-primary max-[360px]:hidden">
                      <Icon aria-hidden className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold max-lg:text-base">{name}</p>
                      <p className="text-muted-foreground max-lg:text-xs">{subtitle}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="col-span-2 lg:max-w-44">
                  <div className="flex items-center justify-between gap-3 max-lg:bg-muted max-lg:px-3 max-lg:py-2.5">
                    <span className="shrink-0 text-xs text-muted-foreground lg:hidden">{first}</span>
                    <span className="font-medium max-lg:text-right">{property ? row.type : user ? roleLabels[row.role] : row.phone || "—"}</span>
                  </div>
                </TableCell>
                <TableCell className="col-start-1 row-start-3 lg:max-w-64">
                  {user ? <WelcomeEmailStatus user={row} refresh={refresh} /> :
                    <div>
                      <p className="text-xs text-muted-foreground lg:hidden">{second}</p>
                      <p className="font-medium">{property ? row.owner : row.properties}</p>
                    </div>}
                </TableCell>
                <TableCell className="col-start-2 row-start-1 justify-self-end lg:w-32">
                  <RegistrationStatusBadge status={row.status} />
                </TableCell>
                <TableCell className="col-start-2 row-start-3 justify-self-end text-right lg:w-24 lg:pr-4">
                  <Link href={edit} aria-label={`Edit ${name}${property ? " " + subtitle : ""}`}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }), "px-3 tracking-normal normal-case max-lg:h-11")}>
                    <Pencil className="size-3.5" aria-hidden /> Edit
                  </Link>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
