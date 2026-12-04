"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { DocumentUploader, type CategoryOption, type ListedDocument } from "@/components/shared/document-uploader";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { statusLabels, type RegistryKind } from "@/lib/validators/registration";

export type RegistrationState = { message?: string; fields?: Record<string, string> };
export type RegistrationRecord = {
  id: string;
  status: keyof typeof statusLabels;
  values: Record<string, string | undefined>;
  documents: ListedDocument[];
};

const ownerFields = [
  { key: "email", label: "Email address", type: "email", max: 254 },
  { key: "name", label: "Full name", type: "text", max: 120 },
  { key: "phone", label: "Phone (optional)", type: "tel", max: 40 },
];
const propertyFields = [
  { key: "building", label: "Building", type: "text", max: 120 },
  { key: "unitNo", label: "Unit number", type: "text", max: 40 },
  { key: "type", label: "Property type", type: "text", max: 80 },
];

export function RegistrationForm({ kind, record, categories, owners, action }: {
  kind: RegistryKind;
  record?: RegistrationRecord;
  categories: CategoryOption[];
  owners: { value: string; label: string }[];
  action: (state: RegistrationState, form: FormData) => Promise<RegistrationState>;
}) {
  const [state, save, pending] = useActionState(action, {});
  const [values, setValues] = useState(record?.values ?? {});
  const [status, setStatus] = useState(record?.status ?? "ACTIVE");
  const [ownerId, setOwnerId] = useState(record?.values.ownerId ?? null);
  const owner = kind === "owners";
  const singular = owner ? "owner" : "property";
  const notesKey = owner ? "details" : "accessInstructions";
  const setValue = (name: string, value: string) => setValues((current) => ({ ...current, [name]: value }));

  return (
    <Card size="sm" className="max-w-3xl">
      <CardContent>
        <form action={save} className="grid gap-5">
          {owner && !record && <p className="text-sm text-muted-foreground">To link an existing Owner account, enter its email and leave the password blank. Its account details stay the same. For a new account, enter a name and password.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {(owner ? ownerFields : propertyFields).map(({ key, label, type, max }) => (
              <div className="grid gap-2" key={key}>
                <Label htmlFor={key}>{label}</Label>
                <Input id={key} name={key} type={type} maxLength={max} value={values[key] ?? ""}
                  required={key !== "phone" && (key !== "name" || !!record)}
                  aria-invalid={!!state.fields?.[key]} aria-describedby={state.fields?.[key] ? `${key}-error` : undefined}
                  onChange={(event) => setValue(key, event.target.value)} />
                {state.fields?.[key] && <p id={`${key}-error`} role="alert" className="text-sm text-destructive">{state.fields[key]}</p>}
              </div>
            ))}
            {owner && !record && (
              <div className="grid gap-2">
                <Label htmlFor="owner-password">Password for new account</Label>
                <Input id="owner-password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72}
                  aria-invalid={!!state.fields?.password} aria-describedby="owner-password-help" />
                <p id="owner-password-help" className="text-sm text-muted-foreground">Use at least 8 characters.</p>
                {state.fields?.password && <p role="alert" className="text-sm text-destructive">{state.fields.password}</p>}
              </div>
            )}
            {!owner && (
              <div className="grid gap-2">
                <Label htmlFor="property-owner">Owner</Label>
                <Select name="ownerId" items={owners} value={ownerId} onValueChange={setOwnerId}>
                  <SelectTrigger id="property-owner" className="min-h-11 w-full" aria-invalid={!!state.fields?.ownerId}><SelectValue placeholder="Choose an owner" /></SelectTrigger>
                  <SelectContent>{owners.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
                {state.fields?.ownerId && <p role="alert" className="text-sm text-destructive">{state.fields.ownerId}</p>}
              </div>
            )}
            {record && (
              <div className="grid gap-2">
                <Label htmlFor="record-status">Status</Label>
                <Select name="status" items={statusLabels} value={status} onValueChange={(value) => { if (value) setStatus(value); }}>
                  <SelectTrigger id="record-status" className="min-h-11 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(statusLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor={notesKey}>{owner ? "Owner notes (optional)" : "Access instructions (staff only)"}</Label>
            <Textarea id={notesKey} name={notesKey} maxLength={1000} value={values[notesKey] ?? ""} onChange={(event) => setValue(notesKey, event.target.value)} />
            {state.fields?.[notesKey] && <p role="alert" className="text-sm text-destructive">{state.fields[notesKey]}</p>}
          </div>
          <DocumentUploader categories={categories} documents={record?.documents ?? []} error={state.fields?.documents} />
          {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" disabled={pending}>{pending ? "Saving…" : `Save ${singular}`}</Button>
            <Link href={`/admin/${kind}`} className={buttonVariants({ variant: "outline", size: "lg" })}>Cancel</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
