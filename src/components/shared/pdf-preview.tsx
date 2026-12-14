"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";

export function PdfPreview({ file, name, page = 1, onPageCount }: {
  file: Blob;
  name: string;
  page?: number;
  onPageCount?: (count: number) => void;
}) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>();
  useEffect(() => {
    let active = true;
    let loading: PDFDocumentLoadingTask | undefined;
    async function load() {
      const [pdfjs, buffer] = await Promise.all([import("pdfjs-dist"), file.arrayBuffer()]);
      if (!active) return;
      pdfjs.GlobalWorkerOptions.workerSrc ||= new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;
      loading = pdfjs.getDocument({ data: new Uint8Array(buffer), maxImageSize: 16_000_000, useWasm: false });
      const document = await loading.promise;
      if (active) {
        setPdf(document);
        onPageCount?.(document.numPages);
      }
    }
    void load().catch(() => { if (active) setPdf(null); });
    return () => {
      active = false;
      void loading?.destroy().catch(() => undefined);
    };
  }, [file, onPageCount]);

  if (pdf === null) return <p role="alert" className="text-center text-sm text-muted-foreground">PDF preview unavailable.</p>;
  if (!pdf) return <p role="status" className="text-sm text-muted-foreground">Loading preview…</p>;
  return <PdfPage key={page} pdf={pdf} number={page} name={name} maxSize={onPageCount ? 2400 : 640} />;
}

function PdfPage({ pdf, number, name, maxSize }: {
  pdf: PDFDocumentProxy; number: number; name: string; maxSize: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  useEffect(() => {
    let active = true;
    let rendering: RenderTask | undefined;
    async function draw() {
      const [page, pdfjs] = await Promise.all([pdf.getPage(number), import("pdfjs-dist")]);
      const canvas = canvasRef.current;
      if (!active || !canvas) return;
      const original = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: maxSize / Math.max(original.width, original.height) });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      rendering = page.render({ canvas, viewport, annotationMode: pdfjs.AnnotationMode.DISABLE });
      await rendering.promise;
      if (active) setStatus("ready");
    }
    void draw().catch(() => { if (active) setStatus("unavailable"); });
    return () => {
      active = false;
      rendering?.cancel();
    };
  }, [pdf, number, maxSize]);

  return (
    <div className="relative grid size-full min-h-0 min-w-0 place-items-center" aria-busy={status === "loading"}>
      <canvas ref={canvasRef} role="img" aria-label={`${name}, page ${number}`} hidden={status !== "ready"} className="absolute inset-0 size-full object-contain" />
      {status === "loading" && <p role="status" className="text-sm text-muted-foreground">Loading preview…</p>}
      {status === "unavailable" && <p role="alert" className="text-sm text-muted-foreground">PDF preview unavailable.</p>}
    </div>
  );
}
