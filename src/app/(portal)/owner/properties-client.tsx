"use client";

import { PropertyCard } from "@/components/shared/property-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOwnerPropertiesQuery } from "@/store/registry-api";

export function OwnerPropertiesClient() {
  const { currentData, isError, refetch } = useOwnerPropertiesQuery(undefined, { refetchOnMountOrArgChange: true });
  if (isError && !currentData) return <div role="alert"><p>Could not load properties.</p><Button variant="outline" onClick={() => refetch()}>Try again</Button></div>;
  if (!currentData) return <Skeleton className="h-28 w-full" aria-label="Loading properties" />;
  return currentData.length ? <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-4">{currentData.map((property) => <PropertyCard key={property.id} property={property} />)}</div>
    : <p className="text-sm text-muted-foreground">You don’t have any assigned properties.</p>;
}
