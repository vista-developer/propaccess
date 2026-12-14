"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { useActionState, useState } from "react";
import { toast } from "sonner";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createRequestAction, type WorkflowState } from "@/app/(portal)/workflow-actions";
import { DocumentUploader } from "@/components/shared/document-uploader";
import { agentPhoneSchema } from "@/lib/validators/phone";
import { nocEnabled } from "@/lib/features";
import { formatDateTime } from "@/lib/format-date";
import { requestDurations, requestWindow } from "@/lib/request-schedule";
import "./access-request-phone.css";

type PropertyOption = { id: string; building: string; unitNo: string };
const requestDocuments = [
  { code: "EMIRATES_ID", label: "Emirates ID (required)", required: true },
  ...(nocEnabled ? [{ code: "NOC", label: "NOC (optional)" }] : []),
];

export function AccessRequestForm({ properties, cancelHref, initialStart }: {
  properties: PropertyOption[];
  cancelHref: string;
  initialStart: string;
}) {
  const router = useRouter();
  const [state, save, pending] = useActionState<WorkflowState, FormData>(async (_, form) => {
    const result = await createRequestAction(form);
    if (result.saved) {
      toast.success("Access request submitted successfully.", { description: "Pending review." });
      router.replace(cancelHref);
    }
    return result;
  }, {});
  const [start, setStart] = useState(initialStart);
  const [durationIndex, setDurationIndex] = useState(0);
  const duration = requestDurations[durationIndex];
  const { startAt, endAt } = requestWindow(start, duration.minutes);
  const [phone, setPhone] = useState({ digits: "971", dialCode: "971" });
  const [phoneError, setPhoneError] = useState<string>();
  const visitorPhone = phone.digits && phone.digits !== phone.dialCode ? `+${phone.digits}` : "";
  const visitorPhoneError = phoneError ?? state.fields?.visitorPhone;
  const propertyItems = properties.map(({ id, building, unitNo }) => ({ value: id, label: `${building} · Unit ${unitNo}` }));

  function validatePhone() {
    const result = agentPhoneSchema.safeParse(visitorPhone);
    setPhoneError(result.success ? undefined : result.error.issues[0]?.message);
    return result.success;
  }

  return (
    <Card size="sm" className="max-w-3xl overflow-visible"><CardContent>
      <form action={save} className="grid gap-5" onSubmit={(event) => {
        if (!validatePhone()) {
          event.preventDefault();
          document.getElementById("agent-phone")?.focus();
        }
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
          <div className="grid gap-2">
            <Label htmlFor="agent-name">Agent Name</Label>
            <Input id="agent-name" name="visitorName" maxLength={120} required aria-invalid={!!state.fields?.visitorName} />
            {state.fields?.visitorName && <p role="alert" className="text-sm text-destructive">{state.fields.visitorName}</p>}
          </div>
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="agent-phone">Agent Phone</Label>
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
                id: "agent-phone",
                required: true,
                autoComplete: "tel",
                "aria-invalid": !!visitorPhoneError,
                "aria-describedby": visitorPhoneError ? "agent-phone-error" : undefined,
              }}
            />
            <input type="hidden" name="visitorPhone" value={visitorPhone} />
            {visitorPhoneError && <p id="agent-phone-error" role="alert" className="text-sm text-destructive">{visitorPhoneError}</p>}
          </div>
          <div className="grid min-w-0 gap-2 sm:col-span-2">
            <Label htmlFor="agent-company">Agent Company (optional)</Label>
            <Input id="agent-company" name="agentCompany" maxLength={120} aria-invalid={!!state.fields?.agentCompany}
              aria-describedby={state.fields?.agentCompany ? "agent-company-error" : undefined} />
            {state.fields?.agentCompany && <p id="agent-company-error" role="alert" className="text-sm text-destructive">{state.fields.agentCompany}</p>}
          </div>
          <div className="grid min-w-0 content-start gap-2">
            <Label htmlFor="request-start">Start time (Dubai)</Label>
            <Input id="request-start" type="datetime-local" required className="h-11"
              value={start} onChange={(event) => setStart(event.target.value)}
              aria-invalid={!!state.fields?.startAt} />
            <input type="hidden" name="startAt" value={startAt} />
            {state.fields?.startAt && <p role="alert" className="text-sm text-destructive">{state.fields.startAt}</p>}
          </div>
          <div className="grid min-w-0 content-start gap-2">
            <Label htmlFor="request-duration">Duration (max 2 hours)</Label>
            <div className="flex items-center justify-between border-b border-input">
              <Button type="button" variant="outline" size="icon-lg" aria-label="Subtract 30 minutes"
                disabled={durationIndex === 0} onClick={() => setDurationIndex(durationIndex - 1)}>
                <Minus />
              </Button>
              <output id="request-duration" className="text-sm font-medium">{duration.label}</output>
              <Button type="button" variant="outline" size="icon-lg" aria-label="Add 30 minutes"
                disabled={durationIndex === requestDurations.length - 1} onClick={() => setDurationIndex(durationIndex + 1)}>
                <Plus />
              </Button>
            </div>
            <input type="hidden" name="endAt" value={endAt} />
            <p className="text-sm text-muted-foreground" aria-live="polite">{endAt && `Ends ${formatDateTime(endAt)}`}</p>
            {state.fields?.endAt && <p role="alert" className="text-sm text-destructive">{state.fields.endAt}</p>}
          </div>
        </div>
        <div className="grid gap-2"><Label htmlFor="request-purpose">Purpose</Label><Textarea id="request-purpose" name="purpose" maxLength={500} required aria-invalid={!!state.fields?.purpose} />{state.fields?.purpose && <p role="alert" className="text-sm text-destructive">{state.fields.purpose}</p>}</div>
        <DocumentUploader categories={requestDocuments} documents={[]} error={state.fields?.documents} />
        {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
        <div className="flex flex-wrap gap-2"><Button type="submit" size="lg" disabled={pending}>{pending ? "Sending…" : "Send request"}</Button><Link href={cancelHref} className={buttonVariants({ variant: "outline", size: "lg" })}>Cancel</Link></div>
      </form>
    </CardContent></Card>
  );
}
