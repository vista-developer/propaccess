import Link from "next/link";
import { Pencil, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { statusLabels, type RegistryKind } from "@/lib/validators/registration";

export type RegistrationRow = { id: string; name: string; detail: string; status: keyof typeof statusLabels };

export function RegistrationList({ kind, rows, q, page, hasNext, canRegister }: {
  kind: RegistryKind; rows: RegistrationRow[]; q: string; page: number; hasNext: boolean; canRegister: boolean;
}) {
  const owner = kind === "owners";
  const title = owner ? "Owners" : "Properties";
  const base = `/admin/${kind}`;
  const pageHref = (number: number) => `${base}?${new URLSearchParams({ q, page: String(number) })}`;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <form action={base} className="flex min-w-0 flex-1 items-end gap-2 sm:flex-none">
          <div className="min-w-0 flex-1 sm:w-72">
            <Label htmlFor="registry-search" className="sr-only">{owner ? "Search by name or email" : "Search by building, unit, or owner"}</Label>
            <Input id="registry-search" name="q" type="search" placeholder={`Search ${kind}`} defaultValue={q} maxLength={100} />
          </div>
          <Button type="submit" variant="outline" size="icon-lg" aria-label={`Search ${kind}`}><Search aria-hidden="true" /></Button>
        </form>
        {canRegister && (
          <Link href={`${base}?new=1`} className={buttonVariants({ size: "lg", className: "px-3 sm:px-8" })}>
            <Plus aria-hidden="true" /> Register {owner ? "owner" : "property"}
          </Link>
        )}
      </div>
      <Card size="sm">
        <CardContent>
          {rows.length > 0 ? (
            <ul className="divide-y">
              {rows.map((row) => (
                <li className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0" key={row.id}>
                  <div className="min-w-0 break-words">
                    <p className="font-semibold">{row.name}</p>
                    <p className="text-sm text-muted-foreground">{row.detail}</p>
                    <Badge variant={row.status === "ACTIVE" ? "default" : "secondary"}>{statusLabels[row.status]}</Badge>
                  </div>
                  <Link href={`${base}?edit=${row.id}`} aria-label={`Edit ${row.name}`}
                    className={buttonVariants({ variant: "ghost", size: "icon-lg" })}><Pencil aria-hidden="true" /></Link>
                </li>
              ))}
            </ul>
          ) : <p>{q ? `No ${kind} match your search.` : canRegister ? `No ${kind} registered.` : "Register an owner before adding a property."}</p>}
          {!canRegister && <Link href="/admin/owners?new=1" className="inline-flex min-h-11 items-center text-primary underline">Register owner</Link>}
        </CardContent>
      </Card>
      {(page > 1 || hasNext) && (
        <nav aria-label={`${title} pages`} className="flex gap-2">
          {page > 1 && <Link href={pageHref(page - 1)} className={buttonVariants({ variant: "outline", size: "lg" })}>Previous</Link>}
          {hasNext && <Link href={pageHref(page + 1)} className={buttonVariants({ variant: "outline", size: "lg" })}>Next</Link>}
        </nav>
      )}
    </div>
  );
}
