import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export function PageNav({ href, page, hasNext }: { href: string; page: number; hasNext: boolean }) {
  if (page === 1 && !hasNext) return null;
  const pageHref = (number: number) => `${href}${href.includes("?") ? "&" : "?"}page=${number}`;
  return <nav aria-label="Pages" className="flex items-center justify-end gap-3">
    {page > 1 && <Link href={pageHref(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}><ChevronLeft aria-hidden="true" /> Previous</Link>}
    <span className="text-sm text-muted-foreground">Page {page}</span>
    {hasNext && <Link href={pageHref(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Next <ChevronRight aria-hidden="true" /></Link>}
  </nav>;
}
