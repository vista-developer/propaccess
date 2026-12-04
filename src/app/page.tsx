import type { Metadata } from "next";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  ClipboardList,
  LayoutDashboard,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "PropAccess",
  description: "Property access requests and visit records",
};

const navigation = [
  {
    href: "#overview",
    label: "Overview",
    icon: LayoutDashboard,
    activeClass:
      "[body:not(:has(#access-requests:target,#visits:target))_&]:bg-primary [body:not(:has(#access-requests:target,#visits:target))_&]:text-primary-foreground",
  },
  {
    href: "#access-requests",
    label: "Access requests",
    icon: ClipboardList,
    activeClass: "[body:has(#access-requests:target)_&]:bg-primary [body:has(#access-requests:target)_&]:text-primary-foreground",
  },
  {
    href: "#visits",
    label: "Visits",
    icon: LogIn,
    activeClass: "[body:has(#visits:target)_&]:bg-primary [body:has(#visits:target)_&]:text-primary-foreground",
  },
];

const accessRequests = [
  {
    property: "Marina Gate · Unit 1804",
    detail: "Leila Mansour · Buyer viewing",
    status: "Pending",
  },
  {
    property: "Park Heights · Unit 607",
    detail: "Daniel Reed · Tenant viewing",
    status: "Pending",
  },
  {
    property: "Creek Rise · Unit 1202",
    detail: "Noor Haddad · Buyer viewing",
    status: "Pending",
  },
];

const visits = [
  {
    property: "Harbour Views · Unit 904",
    detail: "Maya Collins",
    status: "Checked in",
  },
  {
    property: "Marina Gate · Unit 2106",
    detail: "Omar Rahman",
    status: "Scheduled",
  },
  {
    property: "Park Heights · Unit 411",
    detail: "Sara Malik",
    status: "Completed",
  },
];

const stats = [
  {
    label: "Pending requests",
    value: accessRequests.length,
    icon: ClipboardList,
    href: "#access-requests",
  },
  {
    label: "Scheduled visits",
    value: visits.filter(({ status }) => status === "Scheduled").length,
    icon: CalendarClock,
    href: "#visits",
  },
  {
    label: "Checked in",
    value: visits.filter(({ status }) => status === "Checked in").length,
    icon: LogIn,
    href: "#visits",
  },
  { label: "Managed properties", value: 24, icon: Building2 },
];

const activity = [
  {
    id: "access-requests",
    title: "Pending access requests",
    rows: accessRequests,
  },
  {
    id: "visits",
    title: "Visit activity",
    rows: visits,
  },
];

export default function Home() {
  return (
    <>
      <a
        href="#overview"
        className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-background focus:p-3">
        Skip to content
      </a>
      <aside className="fixed inset-x-0 bottom-0 z-10 border-t bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground lg:inset-y-0 lg:right-auto lg:w-60 lg:border-t-0 lg:border-r lg:pb-0">
        <div className="hidden items-center gap-3 px-6 pt-6 pb-8 lg:flex">
          <span className="grid size-9 place-items-center bg-primary text-primary-foreground">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <span className="font-semibold">PropAccess</span>
        </div>
        <nav
          aria-label="Dashboard"
          className="grid grid-cols-3 gap-1 p-2 lg:grid-cols-1 lg:gap-2 lg:px-4 lg:py-0">
          {navigation.map(({ href, label, icon: Icon, activeClass }) => (
            <a
              key={href}
              href={href}
              className={cn(
                "flex min-h-11 flex-col items-center justify-center gap-1 px-1 py-1 text-center text-xs font-medium hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm",
                activeClass,
              )}>
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {label}
            </a>
          ))}
        </nav>
      </aside>

      <div className="lg:ml-60">
        <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
          <div className="mx-auto flex h-14 items-center justify-between gap-3 px-4 text-sm sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center lg:hidden">
              <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
              </span>
              <h1 className="truncate text-base font-semibold tracking-tight">Access overview</h1>
            </div>
            <Badge variant="secondary">Sample data</Badge>
          </div>
        </header>

        <main
          id="overview"
          tabIndex={-1}
          className="mx-auto scroll-mt-16 px-4 pt-6 pb-24 sm:px-8 lg:pb-7">
          <div className="flex justify-end">
            <a
              href="#access-requests"
              className={buttonVariants({ size: "lg" })}>
              View pending requests{" "}
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </a>
          </div>

          <div className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-4">
            {stats.map(({ label, value, icon: Icon, href }) => (
              <Card key={label} size="sm" className="relative gap-2">
                <CardHeader className="grid-cols-[1fr_auto] items-center">
                  <h2 className="text-sm font-medium text-muted-foreground">
                    {href ? (
                      <a
                        className="after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2"
                        href={href}>
                        {label}
                      </a>
                    ) : (
                      label
                    )}
                  </h2>
                  <CardAction className="grid size-8 place-items-center bg-accent text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </CardAction>
                </CardHeader>
                <CardContent className="text-3xl font-semibold tabular-nums">
                  {value}
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            {activity.map(({ id, title, rows }) => (
              <section
                key={id}
                id={id}
                tabIndex={-1}
                className="scroll-mt-16"
                aria-labelledby={`${id}-title`}>
                <Card size="sm" className="h-full">
                  <CardHeader>
                    <CardTitle>
                      <h2 id={`${id}-title`}>{title}</h2>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="divide-y">
                      {rows.map(({ property, detail, status }) => (
                        <li
                          key={property}
                          className="flex items-start justify-between gap-3 py-4 first:pt-0 last:pb-0">
                          <div className="min-w-0">
                            <p className="font-medium">{property}</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {detail}
                            </p>
                          </div>
                          <Badge
                            variant={
                              status === "Completed" ? "secondary" : "default"
                            }>
                            {status}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </section>
            ))}
          </div>
        </main>
      </div>
    </>
  );
}
