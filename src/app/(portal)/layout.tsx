import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { requireRole } from "@/lib/auth/session";
import { roleHome, roles } from "@/lib/auth/roles";
import { signOut } from "../(auth)/actions";
import { PortalAccount, PortalTitle } from "./portal-header";
import { PortalNavigation } from "./portal-navigation";
import { StoreProvider } from "@/store/provider";
import PortalPageSkeleton from "./loading";

async function PortalSidebar() {
  const user = await requireRole(roles);
  if (user.role === "SECURITY") return null;
  return (
    <aside data-sidebar className="peer fixed inset-x-0 bottom-0 z-40 border-t bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground lg:inset-y-0 lg:right-auto lg:w-60 lg:border-t-0 lg:border-r lg:pb-0">
        <Link
          href={roleHome[user.role]}
          className="hidden h-14 items-center gap-3 border-b px-4 font-semibold lg:flex">
          <span className="grid size-8 place-items-center bg-primary text-primary-foreground">
            <ShieldCheck className="size-4" aria-hidden="true" />
          </span>
          PropAccess
        </Link>
        <PortalNavigation role={user.role} viewerId={user.id} />
      </aside>
  );
}

async function PortalUser() {
  const user = await requireRole(roles);
  return <PortalAccount name={user.name} role={user.role} signOut={signOut} />;
}

async function PortalHomeLink() {
  const user = await requireRole(roles);
  return <Link href={roleHome[user.role]} aria-label="PropAccess home" className="grid size-11 shrink-0 place-items-center text-primary lg:hidden"><ShieldCheck className="size-5" aria-hidden="true" /></Link>;
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <StoreProvider>
      <Toaster position="top-center" richColors />
      <a href="#portal-content" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-background focus:p-3">Skip to content</a>
      <Suspense fallback={<aside data-sidebar aria-label="Loading navigation" className="peer fixed inset-x-0 bottom-0 z-40 h-16 border-t bg-sidebar lg:inset-y-0 lg:right-auto lg:h-auto lg:w-60 lg:border-t-0 lg:border-r" />}>
        <PortalSidebar />
      </Suspense>
      <div className="min-w-0 lg:peer-data-[sidebar]:ml-60">
        <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Suspense fallback={<span aria-hidden="true" className="grid size-11 shrink-0 place-items-center text-primary lg:hidden"><ShieldCheck className="size-5" /></span>}><PortalHomeLink /></Suspense>
              <Suspense
                fallback={<Skeleton className="h-4 w-24" aria-hidden="true" />}>
                <PortalTitle />
              </Suspense>
            </div>
            <Suspense fallback={<Skeleton className="size-11" aria-label="Loading account" />}><PortalUser /></Suspense>
          </div>
        </header>
        <main
          id="portal-content"
          tabIndex={-1}
          className="w-full px-4 pt-6 pb-24 sm:px-8 lg:pb-7">
          <Suspense fallback={<PortalPageSkeleton />}>
            {children}
          </Suspense>
        </main>
      </div>
    </StoreProvider>
  );
}
