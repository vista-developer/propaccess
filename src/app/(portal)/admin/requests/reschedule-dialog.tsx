"use client";

import { useState, useTransition } from "react";
import { CalendarSync } from "lucide-react";
import { useDispatch } from "react-redux";
import type { RequestRow } from "@/components/shared/access-request-row";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dubaiDateTimeInput } from "@/lib/format-date";
import { registryApi } from "@/store/registry-api";
import { rescheduleAction, type WorkflowState } from "../../workflow-actions";

export function RescheduleDialog({ request }: { request: RequestRow }) {
  // Keep the version being edited even if the list refreshes in the background.
  const [original, setOriginal] = useState<RequestRow>();
  const [state, setState] = useState<WorkflowState>({});
  const [pending, start] = useTransition();
  const dispatch = useDispatch();
  return (
    <Dialog open={!!original} onOpenChange={open => { if (!open && !pending) setOriginal(undefined); }}>
      <Button type="button" variant="link" size="sm" className="h-11 px-0 tracking-normal normal-case lg:h-7"
        aria-label={`Reschedule visit for ${request.visitorName}`}
        onClick={() => { setState({}); setOriginal(request); }}>
        <CalendarSync aria-hidden /> Reschedule
      </Button>
      {original && <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader className="pr-8">
          <DialogTitle>Reschedule visit</DialogTitle>
          <DialogDescription className="[overflow-wrap:anywhere]">
            {original.visitorName} · {original.property.building} · Unit {original.property.unitNo}
          </DialogDescription>
        </DialogHeader>
        <form className="grid min-w-0 gap-4" onSubmit={event => {
          event.preventDefault();
          if (pending) return;
          const form = new FormData(event.currentTarget);
          for (const field of ["startAt", "endAt"]) {
            form.set(field, form.get(field) + ":00+04:00");
          }
          form.set("requestId", original.id);
          form.set("updatedAt", new Date(original.updatedAt).toISOString());
          start(async () => {
            const result = await rescheduleAction(form);
            setState(result);
            if (result.saved) {
              dispatch(registryApi.util.invalidateTags(["Workflow"]));
              setOriginal(undefined);
            }
          });
        }}>
          {(["startAt", "endAt"] as const).map(field => (
            <div key={field} className="grid min-w-0 gap-2">
              <Label htmlFor={field}>{field === "startAt" ? "Start" : "End"} date and time (Dubai)</Label>
              <Input id={field} name={field} type="datetime-local" required className="h-11"
                defaultValue={dubaiDateTimeInput(original[field])} aria-invalid={!!state.fields?.[field]} />
              {state.fields?.[field] && <p role="alert" className="text-sm text-destructive">{state.fields[field]}</p>}
            </div>
          ))}
          <p className="bg-muted p-3 text-sm">
            {original.status === "APPROVED"
              ? "The visit stays approved. The same QR and code will work for the new times."
              : "The request will still need approval."} Check-in opens 30 minutes before the start.
          </p>
          {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOriginal(undefined)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>}
    </Dialog>
  );
}
