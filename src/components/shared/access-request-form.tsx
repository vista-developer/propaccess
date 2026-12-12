"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createRequestAction } from "@/app/(portal)/workflow-actions";
import { DocumentUploader } from "@/components/shared/document-uploader";
import { optionalInternationalPhoneSchema } from "@/lib/validators/phone";
import { nocEnabled } from "@/lib/features";
import "./access-request-phone.css";

type PropertyOption = { id: string; building: string; unitNo: string };
const requestDocuments = [
  { code: "EMIRATES_ID", label: "Emirates ID (optional)" },
  { code: "PASSPORT", label: "Passport (optional)" },
  ...(nocEnabled ? [{ code: "NOC", label: "NOC (optional)" }] : []),
];

export function AccessRequestForm({ properties, cancelHref }: { properties: PropertyOption[]; cancelHref: string }) {
  const [state, save, pending] = useActionState(createRequestAction, {});
  const [phone, setPhone] = useState({ digits: "971", dialCode: "971" });
  const [phoneError, setPhoneError] = useState<string>();
  const visitorPhone = phone.digits && phone.digits !== phone.dialCode ? `+${phone.digits}` : "";
  const visitorPhoneError = phoneError ?? state.fields?.visitorPhone;
  const propertyItems = properties.map(({ id, building, unitNo }) => ({ value: id, label: `${building} · Unit ${unitNo}` }));

  function validatePhone() {
    const result = optionalInternationalPhoneSchema.safeParse(visitorPhone);
    setPhoneError(result.success ? undefined : result.error.issues[0]?.message);
    return result.success;
  }

  function submit(form: FormData) {
    for (const key of ["startAt", "endAt"]) {
      const value = form.get(key);
      if (typeof value === "string" && value) {
        const date = new Date(value);
        if (!Number.isNaN(date.getTime())) form.set(key, date.toISOString());
      }
    }
    save(form);
  }
  return (
    <Card size="sm" className="max-w-3xl overflow-visible"><CardContent>
      <form action={submit} className="grid gap-5" onSubmit={(event) => {
        if (!validatePhone()) event.preventDefault();
      }}>
        <div className="grid gap-2">
          <Label htmlFor="request-property">Property</Label>
          <Select name="propertyId" items={propertyItems}>
            <SelectTrigger id="request-property" className="min-h-11 w-full" aria-invalid={!!state.fields?.propertyId}><SelectValue placeholder="Choose a property" /></SelectTrigger>
            <SelectContent>{propertyItems.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
          </Select>
          {state.fields?.propertyId && <p role="alert" className="text-sm text-destructive">{state.fields.propertyId}</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2"><Label htmlFor="visitor-name">Visitor name</Label><Input id="visitor-name" name="visitorName" maxLength={120} required aria-invalid={!!state.fields?.visitorName} />{state.fields?.visitorName && <p role="alert" className="text-sm text-destructive">{state.fields.visitorName}</p>}</div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="visitor-phone">Visitor phone (optional)</Label>
            <PhoneInput
              country="ae"
              countryCodeEditable={false}
              disableCountryGuess
              value={phone.digits}
              onChange={(digits, country) => {
                setPhone({ digits, dialCode: "dialCode" in country ? country.dialCode : "" });
                setPhoneError(undefined);
              }}
              onBlur={validatePhone}
              enableSearch
              searchPlaceholder="Search countries"
              enableLongNumbers
              specialLabel=""
              containerClass="access-request-phone"
              inputProps={{
                id: "visitor-phone",
                autoComplete: "tel",
                "aria-invalid": !!visitorPhoneError,
                "aria-describedby": visitorPhoneError ? "visitor-phone-error" : undefined,
              }}
            />
            <input type="hidden" name="visitorPhone" value={visitorPhone} />
            {visitorPhoneError && <p id="visitor-phone-error" role="alert" className="text-sm text-destructive">{visitorPhoneError}</p>}
          </div>
          <div className="grid gap-2"><Label htmlFor="request-start">Start time</Label><Input id="request-start" name="startAt" type="datetime-local" required aria-invalid={!!state.fields?.startAt} />{state.fields?.startAt && <p role="alert" className="text-sm text-destructive">{state.fields.startAt}</p>}</div>
          <div className="grid gap-2"><Label htmlFor="request-end">End time</Label><Input id="request-end" name="endAt" type="datetime-local" required aria-invalid={!!state.fields?.endAt} />{state.fields?.endAt && <p role="alert" className="text-sm text-destructive">{state.fields.endAt}</p>}</div>
        </div>
        <div className="grid gap-2"><Label htmlFor="request-purpose">Purpose</Label><Textarea id="request-purpose" name="purpose" maxLength={500} required aria-invalid={!!state.fields?.purpose} />{state.fields?.purpose && <p role="alert" className="text-sm text-destructive">{state.fields.purpose}</p>}</div>
        <DocumentUploader categories={requestDocuments} documents={[]} error={state.fields?.documents} />
        {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
        <div className="flex flex-wrap gap-2"><Button type="submit" size="lg" disabled={pending}>{pending ? "Sending…" : "Send request"}</Button><Link href={cancelHref} className={buttonVariants({ variant: "outline", size: "lg" })}>Cancel</Link></div>
      </form>
    </CardContent></Card>
  );
}
