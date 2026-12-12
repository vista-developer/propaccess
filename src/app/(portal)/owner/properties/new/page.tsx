import { Suspense } from "react";
import { requireRole } from "@/lib/auth/session";
import { documentCategories } from "@/lib/services/documents";
import { RegistrationForm } from "../../../admin/[collection]/registration-form";
import PortalPageSkeleton from "../../../loading";
import { addProperty } from "./actions";

export default function AddPropertyPage() {
  return (
    <Suspense fallback={<PortalPageSkeleton />}>
      <PropertyForm />
    </Suspense>
  );
}

async function PropertyForm() {
  const owner = await requireRole(["OWNER"]);
  const categories = await documentCategories("PROPERTY");
  return (
    <RegistrationForm kind="properties" ownerName={owner.name} owners={[]} categories={categories} action={addProperty} />
  );
}
