"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { PageNav } from "@/components/shared/page-nav";
import { Button, buttonVariants } from "@/components/ui/button";
import { useNocsQuery } from "@/store/registry-api";
import type { nocStatuses } from "@/lib/validators/noc";
import { NocList } from "./noc-list";
import { NocReviewDialog } from "./admin/nocs/noc-review-dialog";
import PortalPageSkeleton from "./loading";

const filters = [
  { label: "All", value: undefined },
  { label: "Pending", value: "PENDING" },
  { label: "Approved", value: "APPROVED" },
  { label: "Rejected", value: "REJECTED" },
] as const;

export function NocWorkspace({ review = false, page, status }: {
  review?: boolean; page: number; status?: (typeof nocStatuses)[number];
}) {
  const href = review ? "/admin/nocs" : "/owner/nocs";
  const { currentData, isError, refetch } = useNocsQuery({ page, status }, { refetchOnMountOrArgChange: true });

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter NOC requests by status" className="flex flex-wrap gap-1">
          {filters.map(({ label, value }) => (
            <Link key={label} href={value ? `${href}?status=${value}` : href}
              aria-current={status === value ? "page" : undefined}
              className={buttonVariants({ size: "lg", variant: status === value ? "secondary" : "ghost" })}>{label}</Link>
          ))}
        </nav>
        {!review && <Link href="/owner/nocs/new" className={buttonVariants({ size: "lg" })}><Plus aria-hidden="true" /> New NOC request</Link>}
      </div>
      {isError ? (
        <div role="alert" className="grid justify-items-start gap-3">
          <p>Could not load NOC requests.</p>
          <Button variant="outline" onClick={() => refetch()}>Try again</Button>
        </div>
      ) : currentData ? (
        <>
          <NocList rows={currentData.rows} review={review}
            actions={review ? (row) => row.status === "PENDING" && <NocReviewDialog id={row.id} type={row.type} /> : undefined} />
          <PageNav href={status ? `${href}?status=${status}` : href} page={page} hasNext={currentData.hasNext} />
        </>
      ) : <PortalPageSkeleton />}
    </div>
  );
}
