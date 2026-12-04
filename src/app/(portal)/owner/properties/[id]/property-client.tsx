"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PropertyCard } from "@/components/shared/property-card";
import { VisitTimeline } from "@/components/shared/visit-timeline";
import { PageNav } from "@/components/shared/page-nav";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOwnerPropertyQuery } from "@/store/registry-api";

export function OwnerPropertyClient({ id, page }: { id: string; page: number }) {
  const { currentData, isError, refetch } = useOwnerPropertyQuery({ id, page }, { refetchOnMountOrArgChange: true });
  return <div className="grid max-w-xl gap-4">
    <Link href="/owner" className={buttonVariants({ variant: "ghost", size: "lg", className: "justify-self-start px-0" })}><ArrowLeft aria-hidden="true" /> My properties</Link>
    {!currentData && !isError && <Skeleton className="h-28 w-full" aria-label="Loading property" />}
    {isError && !currentData && <div role="alert"><p>Property unavailable.</p><Button variant="outline" onClick={() => refetch()}>Try again</Button></div>}
    {currentData && <><PropertyCard property={currentData.property} detail /><VisitTimeline visits={currentData.timeline.rows} /><PageNav href={`/owner/properties/${id}`} page={page} hasNext={currentData.timeline.hasNext} /></>}
  </div>;
}
