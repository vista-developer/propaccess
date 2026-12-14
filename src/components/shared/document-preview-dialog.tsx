"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Eye, Paperclip, ZoomIn, ZoomOut } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { documentTypes } from "@/lib/validators/registration";
import { PdfPreview } from "./pdf-preview";

type Attachment = { id: string; label: string; fileName: string | null };

export function DocumentPreviewDialog({ attachment, variant = "link" }: {
  attachment: Attachment;
  variant?: "link" | "row";
}) {
  const { id, label, fileName } = attachment;
  const href = "/api/documents/" + id;
  return (
    <Dialog>
      {variant === "row" ? (
        <DialogTrigger type="button" className="group flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 text-left focus-visible:outline-2">
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {label}
            {fileName && <span className="block text-muted-foreground">{fileName}</span>}
          </span>
          <span className="inline-flex shrink-0 items-center gap-2 text-primary underline-offset-4 group-hover:underline">
            <Eye aria-hidden className="size-4" /> View
          </span>
        </DialogTrigger>
      ) : (
        <DialogTrigger type="button" className="mt-1 flex min-h-11 max-w-full cursor-pointer items-center gap-1.5 text-left text-xs text-primary hover:underline focus-visible:outline-2 max-lg:border max-lg:px-2.5 max-lg:font-medium">
          <Paperclip aria-hidden className="size-3.5 shrink-0" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{label}{fileName && " · " + fileName}</span>
        </DialogTrigger>
      )}
      <DialogContent className="grid-cols-1 gap-3 p-4 sm:max-w-4xl [&_[data-slot=dialog-close]]:top-3 [&_[data-slot=dialog-close]]:right-3 [&_[data-slot=dialog-close]]:size-11">
        <DialogHeader className="min-w-0 gap-1 pr-12">
          <DialogTitle className="truncate text-base tracking-normal normal-case">{label}</DialogTitle>
          <DialogDescription className="truncate">{fileName || "Document preview"}</DialogDescription>
        </DialogHeader>
        <AttachmentPreview href={href} name={fileName || label} />
      </DialogContent>
    </Dialog>
  );
}

function AttachmentPreview({ href, name }: { href: string; name: string }) {
  const [preview, setPreview] = useState<{ pdf: Blob } | { image: string }>();
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [zoom, setZoom] = useState(100);
  const viewport = useRef<HTMLDivElement>(null);
  const previousZoom = useRef(zoom);

  // Keep the same part of the document in view as the preview grows or shrinks.
  useLayoutEffect(() => {
    const box = viewport.current;
    if (!box) return;
    const ratio = zoom / previousZoom.current;
    box.scrollLeft = (box.scrollLeft + box.clientWidth / 2) * ratio - box.clientWidth / 2;
    box.scrollTop = (box.scrollTop + box.clientHeight / 2) * ratio - box.clientHeight / 2;
    previousZoom.current = zoom;
  }, [zoom]);

  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;
    async function load() {
      const response = await fetch(href + "?preview=1", { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error("Preview unavailable");
      const file = await response.blob();
      if (controller.signal.aborted) return;
      if (!documentTypes.some(type => type === file.type)) throw new Error("Unsupported document");
      if (file.type === "application/pdf") {
        setPreview({ pdf: file });
      } else {
        url = URL.createObjectURL(file);
        setPreview({ image: url });
      }
    }
    void load().catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [href]);

  return (
    <>
      <div ref={viewport} tabIndex={zoom > 100 ? 0 : undefined} className="h-[min(68dvh,calc(100dvh-11rem))] overflow-auto overscroll-contain bg-muted">
        <div className="relative grid place-items-center" style={{ width: zoom + "%", height: zoom + "%" }}>
          {failed ? <p role="alert" className="p-4 text-center">Could not open this file. Close the preview and try again.</p>
            : !preview ? <p role="status" className="text-muted-foreground">Loading preview…</p>
            : "pdf" in preview ? <PdfPreview file={preview.pdf} name={name} page={page} onPageCount={setPages} />
            : <Image unoptimized fill src={preview.image} alt={name} className="object-contain" onError={() => setFailed(true)} />}
        </div>
      </div>
      <div className="flex items-center justify-between gap-1">
        <div className="flex">
          <Button variant="ghost" size="icon-lg" aria-label="Zoom out" disabled={zoom === 100 || failed} onClick={() => setZoom(zoom - 50)}><ZoomOut /></Button>
          <Button variant="ghost" size="icon-lg" aria-label="Zoom in" disabled={zoom === 300 || failed || !preview} onClick={() => setZoom(zoom + 50)}><ZoomIn /></Button>
        </div>
        {pages > 1 && <div className="flex items-center">
          <Button variant="ghost" size="icon-lg" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft /></Button>
          <span aria-live="polite" className="text-xs tabular-nums">{page} / {pages}</span>
          <Button variant="ghost" size="icon-lg" aria-label="Next page" disabled={page === pages} onClick={() => setPage(page + 1)}><ChevronRight /></Button>
        </div>}
        <a href={href} aria-label="Download attachment" className={buttonVariants({ variant: "outline", size: "lg", className: "max-sm:size-11 max-sm:px-0 sm:px-3" })}>
          <Download aria-hidden /><span className="hidden sm:inline">Download</span>
        </a>
      </div>
    </>
  );
}
