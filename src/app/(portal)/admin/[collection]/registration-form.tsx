"use client";

import Link from "next/link";
import { Building2, UserRound } from "lucide-react";
import { useActionState, useState } from "react";
import { DocumentUploader, type CategoryOption, type ListedDocument } from "@/components/shared/document-uploader";
import { OptionalPasswordField } from "@/components/shared/optional-password-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { registrationBuilding, statusLabels, type RegistryKind } from "@/lib/validators/registration";

export type RegistrationState = { message?: string; fields?: Record<string, string> };
export type RegistrationRecord = {
  id: string;
  status: keyof typeof statusLabels;
  values: Record<string, string | undefined>;
  documents: ListedDocument[];
};

type RegistrationField = { key: string; label: string; type: string; max: number; placeholder?: string };
const ownerFields: RegistrationField[] = [
  { key: "email", label: "Email address", type: "email", max: 254 },
  { key: "name", label: "Full name", type: "text", max: 120 },
  { key: "phone", label: "Phone (optional)", type: "tel", max: 40 },
];
const propertyFields: RegistrationField[] = [
  { key: "building", label: "Building", type: "text", max: 120 },
  { key: "unitNo", label: "Unit number", type: "text", max: 40, placeholder: "e.g. 2001-1" },
  { key: "type", label: "Property type", type: "text", max: 80, placeholder: "e.g. Apartment or villa" },
];

export function RegistrationForm({ kind, record, categories, owners, ownerName, action }: {
  kind: RegistryKind;
  record?: RegistrationRecord;
  categories: CategoryOption[];
  owners: { value: string; label: string }[];
  ownerName?: string;
  action: (state: RegistrationState, form: FormData) => Promise<RegistrationState>;
}) {
  const [state, save, pending] = useActionState(action, {});
  const [values, setValues] = useState<RegistrationRecord["values"]>(
    record?.values ?? (kind === "properties" ? { building: registrationBuilding } : {}),
  );
  const [status, setStatus] = useState(record?.status ?? "ACTIVE");
  const [ownerId, setOwnerId] = useState(record?.values.ownerId ?? null);
  const owner = kind === "owners";
  const selfRegistration = ownerName !== undefined;
  const singular = owner ? "owner" : "property";
  const notesKey = owner ? "details" : "accessInstructions";
  const setValue = (name: string, value: string) => setValues((current) => ({ ...current, [name]: value }));

  return (
    <Card size="sm" className="w-full min-w-0 max-w-3xl border shadow-none ring-0">
      <CardContent>
        <form action={save} className="grid grid-cols-1 gap-5">
          {!owner && <h2 className="flex items-center gap-2 text-base font-semibold">
            <Building2 className="size-5 text-primary" aria-hidden /> Property details
          </h2>}
          
          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
            {(owner ? ownerFields : propertyFields).map(({ key, label, type, max, placeholder }) => (
              <div className="grid min-w-0 gap-2" key={key}>
                <Label htmlFor={key}>{label}</Label>
                <Input id={key} name={key} type={type} maxLength={max} value={values[key] ?? ""}
                  readOnly={key === "building" && !record}
                  className="h-11 border-input px-3 read-only:bg-muted focus-visible:border-ring"
                  placeholder={placeholder}
                  required={key !== "phone" && (key !== "name" || !!record)}
                  aria-invalid={!!state.fields?.[key]} aria-describedby={state.fields?.[key] ? `${key}-error` : undefined}
                  onChange={(event) => setValue(key, event.target.value)} />
                {state.fields?.[key] && <p id={`${key}-error`} role="alert" className="text-sm text-destructive">{state.fields[key]}</p>}
              </div>
            ))}
            {owner && !record && (
              <OptionalPasswordField id="owner-password" error={state.fields?.password} />
            )}
            {selfRegistration && (
              <div className="grid min-w-0 gap-2">
                <span className="text-xs font-semibold tracking-wide uppercase">Owner</span>
                <p className="flex min-h-11 items-center gap-2 border bg-muted px-3 py-2 [overflow-wrap:anywhere]">
                  <UserRound className="size-4 shrink-0 text-muted-foreground" aria-hidden />{ownerName} (you)
                </p>
              </div>
            )}
            {!owner && !selfRegistration && (
              <div className="grid min-w-0 grid-cols-1 gap-2">
                <Label htmlFor="property-owner">Owner</Label>
                <Select name="ownerId" items={owners} value={ownerId} onValueChange={setOwnerId}>
                  <SelectTrigger id="property-owner" className="min-h-11 w-full border-input px-3 focus-visible:border-ring" aria-invalid={!!state.fields?.ownerId}><SelectValue className="min-w-0 truncate" placeholder="Choose an owner" /></SelectTrigger>
                  <SelectContent>{owners.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
                {state.fields?.ownerId && <p role="alert" className="text-sm text-destructive">{state.fields.ownerId}</p>}
              </div>
            )}
            {record && (
              <div className="grid gap-2">
                <Label htmlFor="record-status">Status</Label>
                <Select name="status" items={statusLabels} value={status} onValueChange={(value) => { if (value) setStatus(value); }}>
                  <SelectTrigger id="record-status" className="min-h-11 w-full border-input px-3 focus-visible:border-ring"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(statusLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
          </div>
          {!selfRegistration && <div className="grid gap-2">
            <Label htmlFor={notesKey}>{owner ? "Owner notes (optional)" : "Access instructions (staff only)"}</Label>
            <Textarea id={notesKey} name={notesKey} className="min-h-20 border-input px-3 focus-visible:border-ring"
              placeholder={owner ? undefined : "Optional directions for staff, such as parking or entry details"}
              maxLength={1000} value={values[notesKey] ?? ""} onChange={(event) => setValue(notesKey, event.target.value)} />
            {state.fields?.[notesKey] && <p role="alert" className="text-sm text-destructive">{state.fields[notesKey]}</p>}
          </div>}
          <DocumentUploader categories={categories} documents={record?.documents ?? []} error={state.fields?.documents} />
          {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
          <div className="flex flex-wrap gap-2 border-t pt-4 max-sm:[&>*]:flex-auto max-sm:[&>*]:px-3">
            <Button type="submit" size="lg" disabled={pending}>{pending ? "Saving…" : `Save ${singular}`}</Button>
            <Link href={selfRegistration ? "/owner" : `/admin/${kind}`} className={buttonVariants({ variant: "outline", size: "lg" })}>Cancel</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
