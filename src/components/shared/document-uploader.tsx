"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { PdfPreview } from "./pdf-preview";
import { DocumentPreviewDialog } from "./document-preview-dialog";
import { ExternalLink, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { documentTypes, maxFileBytes } from "@/lib/validators/registration";

export type CategoryOption = { code: string; label: string; required?: boolean };
export type ListedDocument = {
  id: string;
  label: string | null;
  categoryLabel: string;
  fileName: string | null;
  downloadable: boolean;
};

function DocumentFileField({ code, label, required }: CategoryOption) {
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
      <Input ref={input} id={id} name={`document:${code}`} type="file" required={required} accept={documentTypes.join(",")}
        className="h-11 cursor-pointer truncate border-input py-0 pr-2 text-sm leading-11 text-muted-foreground file:mr-3 file:h-full file:cursor-pointer file:border-r file:border-input file:bg-muted file:px-3 file:text-foreground hover:file:bg-accent focus-visible:border-ring"
        hidden={!!url}
        aria-invalid={!!selection?.error} aria-describedby={selection?.error ? `${id}-error document-help` : "document-help"}
        onChange={(event) => select(event.currentTarget.files?.[0])} />
      {selection && url && (
        <Card className="gap-0 overflow-hidden py-0">
          <div className="relative grid h-48 place-items-center bg-muted p-2">
            {pdf ? (
              <PdfPreview key={url} file={selection.file} name={selection.file.name} />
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
            <li className="py-2 text-sm" key={document.id}>
              {document.downloadable ? (
                <DocumentPreviewDialog variant="row" attachment={{
                  id: document.id, label: document.label || document.categoryLabel, fileName: document.fileName,
                }} />
              ) : (
                <span className="[overflow-wrap:anywhere]">
                  {document.label || document.categoryLabel}
                  {document.fileName && <span className="block text-muted-foreground">{document.fileName}</span>}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {categories.length > 0 && (
        <>
          <p id="document-help" className="text-sm text-muted-foreground">
            {categories.some(({ required }) => required)
              ? "Upload a PDF, JPG, or PNG file up to 5 MB."
              : "Optional PDF, JPG, or PNG files. Up to 5 MB each and 10 MB per save."}
          </p>
          <div className={`grid grid-cols-1 items-start gap-4 ${categories.length === 3 ? "@2xl:grid-cols-3" : categories.length > 1 ? "sm:grid-cols-2" : ""}`}>
            {categories.map((category) => (
              <div className="grid min-w-0 grid-cols-1 gap-2" key={category.code}>
                <DocumentFileField {...category} />
              </div>
            ))}
          </div>
        </>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </fieldset>
  );
}
