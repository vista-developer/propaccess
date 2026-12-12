"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, RenderTask } from "pdfjs-dist";
import { Download, ExternalLink, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { documentTypes, maxFileBytes } from "@/lib/validators/registration";

export type CategoryOption = { code: string; label: string };
export type ListedDocument = {
  id: string;
  label: string | null;
  categoryLabel: string;
  fileName: string | null;
  downloadable: boolean;
};

function PdfPreview({ file }: { file: File }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");

  useEffect(() => {
    let active = true;
    let loading: PDFDocumentLoadingTask | undefined;
    let rendering: RenderTask | undefined;

    async function drawFirstPage() {
      const [pdfjs, buffer] = await Promise.all([import("pdfjs-dist"), file.arrayBuffer()]);
      const canvas = canvasRef.current;
      if (!active || !canvas) return;

      pdfjs.GlobalWorkerOptions.workerSrc ||= new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;
      loading = pdfjs.getDocument({ data: new Uint8Array(buffer), maxImageSize: 16_000_000, useWasm: false });
      const document = await loading.promise;
      const page = await document.getPage(1);
      if (!active) return;

      const original = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 640 / Math.max(original.width, original.height) });
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      rendering = page.render({ canvas, viewport, annotationMode: pdfjs.AnnotationMode.DISABLE });
      await rendering.promise;
      if (active) setStatus("ready");
    }

    void drawFirstPage().catch(() => {
      if (active) setStatus("unavailable");
    });

    return () => {
      active = false;
      rendering?.cancel();
      void loading?.destroy().catch(() => undefined);
    };
  }, [file]);

  return (
    <div className="grid size-full place-items-center" aria-busy={status === "loading"}>
      <canvas ref={canvasRef} role="img" aria-label={`Preview of ${file.name}`} hidden={status !== "ready"} className="max-h-full max-w-full object-contain" />
      {status === "loading" && <p role="status" className="text-sm text-muted-foreground">Loading preview…</p>}
      {status === "unavailable" && <p role="status" className="px-2 text-center text-sm text-muted-foreground">Preview unavailable. Open the file in a new tab.</p>}
    </div>
  );
}

function DocumentFileField({ code, label }: CategoryOption) {
  const input = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<{ file: File; url?: string; error?: string }>();
  const url = selection?.url;
  const id = `document-${code}`;
  const pdf = selection?.file.type === "application/pdf";

  useEffect(() => {
    if (url) return () => URL.revokeObjectURL(url);
  }, [url]);

  useEffect(() => {
    const form = input.current?.form;
    const reset = () => setSelection(undefined);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);

  function select(file: File | undefined) {
    if (!file) {
      setSelection(undefined);
      return;
    }
    const error = !documentTypes.some((type) => file.type === type)
      ? "Choose a PDF, JPG, or PNG file."
      : file.size === 0 || file.size > maxFileBytes
        ? "Choose a non-empty file up to 5 MB."
        : undefined;
    setSelection({ file, error, url: error ? undefined : URL.createObjectURL(file) });
  }

  return (
    <>
      <Label htmlFor={id}>{label}</Label>
      <Input ref={input} id={id} name={`document:${code}`} type="file" accept={documentTypes.join(",")}
        className="h-11 cursor-pointer truncate border-input py-0 pr-2 text-sm leading-11 text-muted-foreground file:mr-3 file:h-full file:cursor-pointer file:border-r file:border-input file:bg-muted file:px-3 file:text-foreground hover:file:bg-accent focus-visible:border-ring"
        hidden={!!url}
        aria-invalid={!!selection?.error} aria-describedby={selection?.error ? `${id}-error document-help` : "document-help"}
        onChange={(event) => select(event.currentTarget.files?.[0])} />
      {selection && url && (
        <Card className="gap-0 overflow-hidden py-0">
          <div className="relative grid h-48 place-items-center bg-muted p-2">
            {pdf ? (
              <PdfPreview key={url} file={selection.file} />
            ) : (
              <Image src={url} alt={`Preview of ${selection.file.name}`} fill unoptimized className="object-contain p-2" />
            )}
            <Button type="button" variant="outline" size="icon-lg" aria-label={`Remove selected ${label} file`}
              className="absolute top-2 right-2 z-10 bg-card"
              onClick={() => {
                if (input.current) input.current.value = "";
                setSelection(undefined);
              }}>
              <X aria-hidden="true" />
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t px-3 py-1">
            <span className="min-w-0 flex-1 truncate text-sm font-medium" title={selection.file.name}>{selection.file.name}</span>
            <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${label} preview in a new tab`}
              className="inline-flex min-h-11 min-w-11 items-center justify-center text-primary hover:bg-accent focus-visible:outline-2">
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          </div>
        </Card>
      )}
      {selection?.error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{selection.error}</p>}
      {code === "OTHER" && url && (
        <>
          <Label htmlFor="other-document-label">Other document name (optional)</Label>
          <Input id="other-document-label" name="otherDocumentLabel" maxLength={120} className="h-11 border-input px-3" />
        </>
      )}
    </>
  );
}

export function DocumentUploader({ categories, documents, error }: {
  categories: CategoryOption[];
  documents: ListedDocument[];
  error?: string;
}) {
  return (
    <fieldset className="@container grid min-w-0 grid-cols-1 gap-4 border-t pt-3">
      <legend className="pr-3 text-base font-semibold">
        <span className="flex items-center gap-2"><Paperclip className="size-4 text-primary" aria-hidden /> Documents</span>
      </legend>
      {documents.length > 0 && (
        <ul aria-label="Attached documents" className="divide-y">
          {documents.map((document) => (
            <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm" key={document.id}>
              <span className="min-w-0 break-words">
                {document.label || document.categoryLabel}
                {document.fileName && <span className="block text-muted-foreground">{document.fileName}</span>}
              </span>
              {document.downloadable && (
                <a className="inline-flex min-h-11 items-center gap-2 text-primary underline underline-offset-4" href={`/api/documents/${document.id}`}>
                  <Download className="size-4" aria-hidden="true" /> Download <span className="sr-only">{document.fileName ?? document.categoryLabel}</span>
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
      {categories.length > 0 && (
        <>
          <p id="document-help" className="text-sm text-muted-foreground">
            Optional PDF, JPG, or PNG files. Up to 5 MB each and 10 MB per save.
          </p>
          <div className={`grid grid-cols-1 items-start gap-4 ${categories.length === 3 ? "@2xl:grid-cols-3" : "sm:grid-cols-2"}`}>
            {categories.map(({ code, label }) => (
              <div className="grid min-w-0 grid-cols-1 gap-2" key={code}>
                <DocumentFileField code={code} label={label} />
              </div>
            ))}
          </div>
        </>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </fieldset>
  );
}
