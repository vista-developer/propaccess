"use client";

import Link from "next/link";
import { ArrowRight, Building2, ChevronRight, ClipboardClock, LogIn, RefreshCw, UsersRound, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { dubaiDay } from "@/lib/format-date";
import type { DashboardEntry } from "@/lib/services/dashboard";
import { useDashboardQuery } from "@/store/registry-api";

const zone = "Asia/Dubai";
const date = new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "long", day: "numeric", month: "long" });
const shortDate = new Intl.DateTimeFormat("en-GB", { timeZone: zone, day: "numeric", month: "short" });
const time = new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" });

function StatCard({ label, value, icon: Icon, tone }: {
  label: string; value: number; icon: LucideIcon; tone: string;
}) {
  return (
    <Card size="sm" className={`border-0 p-0 text-background shadow-none ring-0 ${tone}`}>
      <CardContent className="grid h-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 p-3 sm:p-5">
        <p className="col-span-2 text-xs font-medium sm:col-span-1 sm:text-sm">{label}</p>
        <p className="col-start-1 row-start-2 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">{value.toLocaleString("en-GB")}</p>
        <span className="col-start-2 row-start-2 grid size-9 place-items-center border border-background/20 bg-background/10 sm:row-span-2 sm:row-start-1 sm:size-12">
          <Icon className="size-5 sm:size-6" aria-hidden />
        </span>
      </CardContent>
    </Card>
  );
}

const lists = {
  pending: { title: "Pending requests", href: "/admin/requests?status=PENDING", empty: "No upcoming requests need review." },
  arrivals: { title: "Upcoming arrivals", href: "/admin/visits?status=APPROVED", empty: "No approved visits are coming up." },
  onsite: { title: "On site now", href: "/admin/visits?status=CHECKED_IN", empty: "No visitors are checked in." },
};
type ListKind = keyof typeof lists;

function DashboardRow({ entry, kind, now }: { entry: DashboardEntry; kind: ListKind; now: Date }) {
  const start = new Date(entry.startAt);
  const end = new Date(entry.endAt);
  const onsite = kind === "onsite";
  const scheduled = onsite ? end : start;
  const overdue = onsite && end < now;
  const open = !onsite && start <= now;
  const day = dubaiDay(start);
  const { building, unitNo } = entry.property;
  const filters = new URLSearchParams({ q: unitNo, building: building.slice(0, 100), from: day, to: day });

  return (
    <li>
      <Link href={lists[kind].href + "&" + filters} prefetch={false}
        className="flex min-w-0 items-center gap-3 px-4 py-3.5 hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:gap-4 sm:px-5">
        <div className="w-20 shrink-0 border-r pr-2 tabular-nums sm:w-24">
          <p className="font-semibold">{time.format(scheduled)}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{dubaiDay(scheduled) === dubaiDay(now)
            ? onsite ? "Due today" : "Today"
            : (onsite ? "Due " : "") + shortDate.format(scheduled)}</p>
        </div>
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <p className="font-medium">{entry.visitorName}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{building} · Unit {unitNo}</p>
        </div>
        {overdue && <Badge className="bg-status-rejected/10 px-2 py-1 text-xs tracking-normal text-status-rejected normal-case">Overdue</Badge>}
        {open && <Badge className={`px-2 py-1 text-xs tracking-normal normal-case ${kind === "pending"
          ? "bg-status-pending/10 text-status-pending" : "bg-status-approved/10 text-status-approved"}`}>Due now</Badge>}
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

function DashboardList({ kind, rows, now }: { kind: ListKind; rows: DashboardEntry[]; now: Date }) {
  const { title, href, empty } = lists[kind];
  return (
    <Card size="sm" className="min-w-0 gap-0 border py-0 shadow-none ring-0">
      <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 py-2 sm:px-5">
        <CardTitle className="text-base tracking-tight normal-case"><h2>{title}</h2></CardTitle>
        <Link href={href} aria-label={`View all ${title.toLowerCase()}`}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline">
          View all <ArrowRight aria-hidden className="size-4" />
        </Link>
      </CardHeader>
      <CardContent className="border-t px-0">
        {rows.length ? <ul className="divide-y">
          {rows.map(entry => <DashboardRow key={entry.id} entry={entry} kind={kind} now={now} />)}
        </ul> : <p className="px-5 py-8 text-center text-muted-foreground">{empty}</p>}
      </CardContent>
    </Card>
  );
}

export function AdminDashboard({ viewerId }: { viewerId: string }) {
  const { currentData: data, isError, error, isFetching, refetch } = useDashboardQuery(viewerId, {
    pollingInterval: 60_000, refetchOnMountOrArgChange: true,
  });
  if (error && "status" in error && (error.status === 401 || error.status === 403)) {
    return <p role="alert">Dashboard access is unavailable. <Link className="text-primary underline" href="/">Return to sign in</Link></p>;
  }
  if (!data && !isError) return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4" role="status" aria-label="Loading overview">
      {[1, 2, 3, 4].map(key => <Skeleton key={key} className="h-24" />)}
    </div>
  );
  if (!data) return (
    <div role="alert" className="grid justify-items-start gap-3">
      <p>Could not load the overview.</p>
      <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>Try again</Button>
    </div>
  );

  const now = new Date(data.asOf);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4" aria-busy={isFetching}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">{date.format(now)}</h2>
          <span className="text-xs text-muted-foreground sm:text-sm">Updated {time.format(now)} · Dubai</span>
        </div>
        <Button type="button" size="icon-lg" variant="ghost" aria-label="Refresh overview" disabled={isFetching} onClick={() => refetch()}>
          <RefreshCw aria-hidden className={`size-4 ${isFetching ? "motion-safe:animate-spin" : ""}`} />
        </Button>
      </div>
      {isError && <p role="alert" className="text-sm text-destructive">Could not refresh. Showing the last available counts.</p>}
      <section aria-label="Overview counts" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Pending review" value={data.counts.pending} icon={ClipboardClock} tone="bg-status-pending" />
        <StatCard label="Properties" value={data.counts.properties} icon={Building2} tone="bg-status-checked-in" />
        <StatCard label="Owners" value={data.counts.owners} icon={UsersRound} tone="bg-status-approved" />
        <StatCard label="Check-ins Today" value={data.counts.checkInsToday} icon={LogIn} tone="bg-status-completed" />
      </section>
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-2">
        <div className="grid min-w-0 grid-cols-1 gap-4">
          {data.onsite.length > 0 && <DashboardList kind="onsite" rows={data.onsite} now={now} />}
          <DashboardList kind="arrivals" rows={data.arrivals} now={now} />
        </div>
        <DashboardList kind="pending" rows={data.pending} now={now} />
      </div>
    </div>
  );
}
