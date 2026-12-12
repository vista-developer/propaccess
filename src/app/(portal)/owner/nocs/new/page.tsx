import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { nocEnabled } from "@/lib/features";
import { buttonVariants } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/session";
import { nocFormOptions } from "@/lib/services/nocs";
import { submitNocAction } from "../../../noc-actions";
import PortalPageSkeleton from "../../../loading";
import { NocForm } from "./noc-form";

export default function NewNocPage() {
  if (!nocEnabled) notFound();
  return <Suspense fallback={<PortalPageSkeleton />}><NewNocContent /></Suspense>;
}

async function NewNocContent() {
  const owner = await requireRole(["OWNER"]);
  const options = await nocFormOptions(owner.id);
  if (!options.properties.length) {
    return (
      <div className="grid justify-items-start gap-3">
        <p className="text-sm text-muted-foreground">You need an active property to request an NOC.</p>
        <Link href="/owner" className={buttonVariants({ variant: "outline", size: "lg" })}>My properties</Link>
      </div>
    );
  }
  return <NocForm {...options} action={submitNocAction} />;
}
