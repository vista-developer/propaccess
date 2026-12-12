"use client";

import Link from "next/link";
import { ArrowRight, Building2, Plus } from "lucide-react";
import { ListToolbar } from "@/components/shared/list-toolbar";
import { PageNav } from "@/components/shared/page-nav";
import { RegistrationStatusBadge } from "@/components/shared/registration-status-badge";
import { propertyFilters } from "@/components/shared/registry-filters";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { useOwnerPropertiesQuery, type OwnerPropertiesQuery } from "@/store/registry-api";

export function OwnerPropertiesClient({ viewerId, query, page }: OwnerPropertiesQuery) {
  const { currentData, isError, isFetching, refetch } = useOwnerPropertiesQuery(
    { viewerId, query, page }, { refetchOnMountOrArgChange: true },
  );
  const filterKey = new URLSearchParams(query);
  filterKey.delete("q");

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      <ListToolbar key={filterKey.toString()} query={query} path="/owner" total={currentData?.total}
        noun="property" plural="properties" fileName="properties" fields={propertyFilters}>
        <Link href="/owner/properties/new" className={buttonVariants()}>
          <Plus aria-hidden /> Add property
        </Link>
      </ListToolbar>
      {isError && <div role="alert" className="grid justify-items-start gap-3">
        <p>Could not load properties.</p>
        <Button variant="outline" onClick={() => refetch()}>Try again</Button>
      </div>}
      {!currentData && !isError && <Skeleton className="h-28 w-full" aria-label="Loading properties" />}
      {currentData && <div aria-busy={isFetching} className="grid min-w-0 grid-cols-1 gap-4">
        {currentData.rows.length ? (
          <div className="min-w-0 lg:overflow-hidden lg:border lg:bg-card">
            <Table aria-label="My properties" className="block lg:table">
              <TableHeader className="sr-only bg-muted/50 lg:not-sr-only">
                <TableRow>
                  <TableHead className="pl-4">Building</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead>Property type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="grid grid-cols-1 gap-4 lg:table-row-group">
                {currentData.rows.map(property => (
                  <TableRow key={property.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-card hover:bg-card max-lg:border! max-lg:p-4 lg:table-row lg:hover:bg-muted/30 [&>td]:min-w-0 [&>td]:whitespace-normal [&>td]:[overflow-wrap:anywhere] max-lg:[&>td]:p-0">
                    <TableCell className="col-start-1 row-start-1 lg:max-w-64 lg:pl-4">
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-10 shrink-0 place-items-center bg-primary/10 text-primary max-[360px]:hidden">
                          <Building2 aria-hidden className="size-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold max-lg:text-base">{property.building}</p>
                          <p className="text-sm text-muted-foreground lg:hidden">Unit {property.unitNo}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden font-medium lg:table-cell lg:max-w-40">{property.unitNo}</TableCell>
                    <TableCell className="col-span-2 lg:max-w-52">
                      <div className="flex items-center justify-between gap-3 max-lg:bg-muted max-lg:px-3 max-lg:py-2.5">
                        <span className="shrink-0 text-xs text-muted-foreground lg:hidden">Property type</span>
                        <span className="font-medium max-lg:text-right">{property.type}</span>
                      </div>
                    </TableCell>
                    <TableCell className="col-start-2 row-start-1 justify-self-end lg:w-32">
                      <RegistrationStatusBadge status={property.status} />
                    </TableCell>
                    <TableCell className="col-span-2 text-right lg:w-44 lg:pr-4">
                      <Link href={`/owner/properties/${property.id}`} aria-label={`View property at ${property.building}, unit ${property.unitNo}`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "tracking-normal normal-case max-lg:h-11 max-lg:w-full")}>
                        View property <ArrowRight aria-hidden />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : <p className="text-sm text-muted-foreground">
          {query ? "No matching properties. Try clearing the search or filters." : page > 1 ? "No properties on this page." : "You don’t have any assigned properties."}
        </p>}
        <PageNav href={query ? "/owner?" + query : "/owner"} page={page} hasNext={currentData.hasNext} />
      </div>}
    </div>
  );
}
