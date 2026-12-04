"use client";

import Link from "next/link";
import { Pencil, Search, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { roleLabels } from "@/lib/auth/roles";
import { useUsersQuery } from "@/store/registry-api";

export function UsersClient({ q, page }: { q: string; page: number }) {
  const { currentData, isError, refetch } = useUsersQuery({ q, page }, { refetchOnMountOrArgChange: true });
  if (!currentData && isError) return <div role="alert"><p>Could not load users.</p><Button variant="outline" onClick={() => refetch()}>Try again</Button></div>;
  if (!currentData) return <Skeleton className="h-28 w-full" aria-label="Loading users" />;
  const { users, nextPage } = currentData;
  const pageUrl = (number: number) => `/admin/users?${new URLSearchParams({ q, page: String(number) })}`;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <form action="/admin/users" className="flex min-w-0 flex-1 items-end gap-2 sm:flex-none">
          <div className="min-w-0 flex-1 sm:w-64">
            <Label htmlFor="search-users" className="sr-only">Search by name or email</Label>
            <Input id="search-users" name="q" type="search" placeholder="Search users" defaultValue={q} maxLength={100} />
          </div>
          <Button type="submit" variant="outline" size="icon-lg" aria-label="Search users"><Search aria-hidden="true" /></Button>
        </form>
        <Link href="/admin/users/new" className={buttonVariants({ size: "lg", className: "px-3 sm:px-8" })}>
          <UserPlus aria-hidden="true" /> Add user
        </Link>
      </div>
      <Card size="sm">
        <CardContent>
          {users.length ? (
            <ul className="divide-y">
              {users.map((user) => (
                <li key={user.id} className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                  <div className="min-w-0 break-words">
                    <p className="font-semibold">{user.name}</p>
                    <p className="text-muted-foreground">{user.email}</p>
                    <div className="mt-2 flex flex-wrap gap-3">
                      <Badge>{roleLabels[user.role]}</Badge>
                      <Badge variant="secondary">{user.status === "ACTIVE" ? "Active" : "Inactive"}</Badge>
                    </div>
                  </div>
                  <Link href={`/admin/users/${user.id}`} aria-label={`Edit ${user.name}`} className={buttonVariants({ variant: "ghost", size: "icon-lg" })}>
                    <Pencil aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p>{q ? "No users match your search." : "No users on this page."}</p>}
        </CardContent>
      </Card>
      {(page > 1 || nextPage) && (
        <nav aria-label="User pages" className="flex flex-wrap gap-2">
          {page > 1 && <Link href={pageUrl(page - 1)} className={buttonVariants({ variant: "outline", size: "lg" })}>Previous</Link>}
          {nextPage && <Link href={pageUrl(page + 1)} className={buttonVariants({ variant: "outline", size: "lg" })}>Next</Link>}
        </nav>
      )}
    </div>
  );
}
