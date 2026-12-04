"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";
import { useDispatch } from "react-redux";
import { DocumentUploader, type CategoryOption } from "@/components/shared/document-uploader";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { NocActionState } from "@/lib/validators/noc";
import { registryApi } from "@/store/registry-api";

type NocFormProps = {
  properties: { id: string; building: string; unitNo: string }[];
  categories: CategoryOption[];
  action: (state: NocActionState, form: FormData) => Promise<NocActionState>;
};

export function NocForm(props: NocFormProps) {
  const dispatch = useDispatch();
  const router = useRouter();
  const [version, setVersion] = useState(0);

  return <SubmissionForm key={version} {...props} onSaved={() => {
    setVersion((value) => value + 1);
    dispatch(registryApi.util.invalidateTags(["Nocs"]));
    router.replace("/owner/nocs");
  }} />;
}

function SubmissionForm({ properties, categories, action, onSaved }: NocFormProps & { onSaved: () => void }) {
  const [state, save, pending] = useActionState(async (previous: NocActionState, form: FormData) => {
    const result = await action(previous, form);
    if (result.saved) onSaved();
    return result;
  }, {});
  const items = properties.map(({ id, building, unitNo }) => ({ value: id, label: `${building} · Unit ${unitNo}` }));

  return (
    <Card size="sm" className="max-w-3xl">
      <CardContent>
        <form className="grid gap-5" onSubmit={(event) => {
          event.preventDefault();
          if (pending || state.saved) return;
          const form = new FormData(event.currentTarget);
          startTransition(() => save(form));
        }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="noc-property">Property</Label>
              <Select name="propertyId" items={items} required>
                <SelectTrigger id="noc-property" className="min-h-11 w-full" aria-invalid={!!state.fields?.propertyId} aria-describedby={state.fields?.propertyId ? "noc-property-error" : undefined}>
                  <SelectValue placeholder="Choose a property" />
                </SelectTrigger>
                <SelectContent>{items.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
              </Select>
              {state.fields?.propertyId && <p id="noc-property-error" role="alert" className="text-sm text-destructive">{state.fields.propertyId}</p>}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="noc-type">NOC type</Label>
              <Input id="noc-type" name="type" placeholder="e.g. Renovation" maxLength={120} required aria-invalid={!!state.fields?.type} aria-describedby={state.fields?.type ? "noc-type-error" : undefined} />
              {state.fields?.type && <p id="noc-type-error" role="alert" className="text-sm text-destructive">{state.fields.type}</p>}
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="noc-details">Details</Label>
            <Textarea id="noc-details" name="details" maxLength={2000} required aria-invalid={!!state.fields?.details} aria-describedby={state.fields?.details ? "noc-details-error" : undefined} />
            {state.fields?.details && <p id="noc-details-error" role="alert" className="text-sm text-destructive">{state.fields.details}</p>}
          </div>
          <DocumentUploader categories={categories} documents={[]} error={state.fields?.documents} />
          {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" disabled={pending || state.saved}>{pending ? "Sending…" : "Send request"}</Button>
            <Link href="/owner/nocs" className={buttonVariants({ variant: "outline", size: "lg" })}>Cancel</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
