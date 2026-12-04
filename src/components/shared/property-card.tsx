import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { statusLabels } from "@/lib/validators/registration";

export type OwnerProperty = { id: string; building: string; unitNo: string; type: string; status: keyof typeof statusLabels };

export function PropertyCard({ property, detail = false }: { property: OwnerProperty; detail?: boolean }) {
  const title = `${property.building} · Unit ${property.unitNo}`;

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle><h2>{title}</h2></CardTitle>
        <CardDescription>{property.type}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <Badge variant={property.status === "ACTIVE" ? "default" : "secondary"}>{statusLabels[property.status]}</Badge>
        {!detail && <Link href={`/owner/properties/${property.id}`} aria-label={`View ${title}`} className={buttonVariants({ variant: "outline", size: "lg" })}>View property <ArrowRight aria-hidden="true" /></Link>}
      </CardContent>
    </Card>
  );
}
