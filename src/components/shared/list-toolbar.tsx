"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Download, Search, SlidersHorizontal, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type FilterField = {
  key: string;
  label: string;
  options?: Record<string, string>;
  type?: "date";
  placeholder?: string;
};

export function ListToolbar({ query, total, path, noun, plural = noun + "s", placeholder, exportPath, fileName, fields, children }: {
  query: string; total?: number; path: string; noun: string; plural?: string; placeholder?: string;
  exportPath?: string; fileName: string; fields: FilterField[]; children: React.ReactNode;
}) {
  const router = useRouter();
  const applied = new URLSearchParams(query);
  const [search, setSearch] = useState(applied.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function searchFor(value: string) {
    setSearch(value);
    clearTimeout(timer.current);
    const params = new URLSearchParams(query);
    if (value.trim()) params.set("q", value.trim());
    else params.delete("q");
    timer.current = setTimeout(() => {
      router.replace(path + (params.size ? "?" + params : ""), { scroll: false });
    }, 250);
  }

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const count = applied.size - Number(applied.has("q"));

  async function download() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${exportPath}?${query}`);
      if (!response.ok || !response.headers.get("content-type")?.includes("spreadsheetml")) {
        setError(response.status === 413 ? "More than 10,000 matches. Narrow the filters to export." : "Export failed. Refresh and try again.");
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName + ".xlsx";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setError("Could not download the workbook. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="grid min-w-0 gap-3">
    <form id="list-filters" className="grid gap-4" onSubmit={event => {
      // Dialog forms render in a portal but their submit events still bubble through React.
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      clearTimeout(timer.current);
      const params = new URLSearchParams();
      for (const [key, raw] of new FormData(event.currentTarget)) {
        const value = String(raw).trim();
        if (value && !(value === "ALL" && fields.some(field => field.key === key && field.options))) params.set(key, value);
      }
      if ((params.get("from") ?? "") > (params.get("to") ?? "9999-12-31")) {
        setError("The end date must be on or after the start date.");
        setOpen(true);
        return;
      }
      setError("");
      setDirty(false);
      setOpen(false);
      router.push(path + "?" + params);
    }}>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full md:min-w-48 md:max-w-xs md:flex-1">
          <Search aria-hidden className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
          <Input name="q" type="search" value={search} onChange={event => searchFor(event.target.value)}
            maxLength={100} className="border-border bg-card pr-3 pl-9 max-lg:h-11"
            aria-label={`Search ${plural}`} placeholder={placeholder ?? `Search ${plural}`} />
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 empty:hidden md:ml-auto md:w-auto max-lg:[&>*]:h-11 max-lg:[&>*]:flex-auto max-lg:[&>*]:px-2 max-lg:[&>*]:tracking-normal max-lg:[&>*]:normal-case max-[360px]:[&>a]:w-full">
          {fields.length > 0 && <Button type="button" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
            <SlidersHorizontal /> Filters {count > 0 && "(" + count + ")"}
          </Button>}
          {exportPath && <Button type="button" variant="outline" disabled={!total || busy || dirty || search.trim() !== (applied.get("q") ?? "")} onClick={download}>
            <Download /> {busy ? "Exporting..." : "Export"}
          </Button>}
          {children}
        </div>
      </div>
      {fields.length > 0 && <div hidden={!open} onChange={() => setDirty(true)}>
        <div className={`grid items-end gap-4 border bg-card p-4 sm:grid-cols-2 ${fields.length === 4 ? "xl:grid-cols-5" : fields.length === 3 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
          {fields.map(({ key, label, options, type, placeholder }) => <div key={key} className="grid min-w-0 gap-1">
            <Label htmlFor={key}>{label}</Label>
            {options ? <Select name={key} items={options} defaultValue={applied.get(key) ?? "ALL"} onValueChange={() => setDirty(true)}>
              <SelectTrigger id={key} className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(options).map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}</SelectContent>
            </Select> : <Input type={type ?? "text"} name={key} id={key} maxLength={100} placeholder={placeholder} defaultValue={applied.get(key) ?? ""} />}
          </div>)}
          <Button type="submit" variant="secondary">Apply filters</Button>
        </div>
      </div>}
    </form>
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span role="status" className="mr-2 text-muted-foreground">{total === undefined ? "" : `${total} ${total === 1 ? noun : plural}`}</span>
      {Array.from(Array.from(applied).filter(([key]) => key !== "q"), ([key, value]) => {
        const remaining = new URLSearchParams(query);
        remaining.delete(key);
        const field = fields.find(item => item.key === key);
        const label = field?.options?.[value] ?? `${field?.label ?? key} ${value}`;
        return <Link key={key} aria-label={"Remove " + label} href={path + "?" + remaining}
          className={buttonVariants({ size: "xs", variant: "secondary", className: "max-w-full" })}>
          <span className="truncate">{label}</span><X />
        </Link>;
      })}
      {query && <Link href={path} onClick={() => { clearTimeout(timer.current); setSearch(""); }} className="text-primary hover:underline">Clear all</Link>}
      {dirty && !open && <Button size="xs" variant="link" form="list-filters" type="submit">Apply changes</Button>}
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
