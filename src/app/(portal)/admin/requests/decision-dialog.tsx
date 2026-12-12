"use client";

import { useActionState, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { decisionAction } from "../../workflow-actions";
import { useDispatch } from "react-redux";
import { registryApi } from "@/store/registry-api";

export function DecisionDialog({ requestId, visitorName, updatedAt }: { requestId: string; visitorName: string; updatedAt: Date }) {
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const dispatch = useDispatch();
  const [state, save, pending] = useActionState(async (previous: Awaited<ReturnType<typeof decisionAction>>, form: FormData) => {
    const result = await decisionAction(previous, form);
    if (result.saved) { dispatch(registryApi.util.invalidateTags(["Workflow"])); setOpen(false); }
    return result;
  }, {});
  const show = (value: "APPROVED" | "REJECTED") => { setDecision(value); setOpen(true); };
  return (
    <>
      <Button type="button" size="sm" onClick={() => show("APPROVED")}><Check aria-hidden="true" /> Approve</Button>
      <Button type="button" size="sm" variant="outline" onClick={() => show("REJECTED")}><X aria-hidden="true" /> Reject</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{decision === "APPROVED" ? "Approve request" : "Reject request"}</DialogTitle>
            <DialogDescription>{visitorName}</DialogDescription>
          </DialogHeader>
          <form action={save} className="grid gap-4">
            <input type="hidden" name="requestId" value={requestId} />
            <input type="hidden" name="updatedAt" value={new Date(updatedAt).toISOString()} />
            <input type="hidden" name="decision" value={decision} />
            <div className="grid gap-2"><Label htmlFor={`decision-reason-${requestId}`}>Reason {decision === "REJECTED" ? "" : "(optional)"}</Label><Textarea id={`decision-reason-${requestId}`} name="reason" maxLength={500} required={decision === "REJECTED"} aria-invalid={!!state.fields?.reason} />{state.fields?.reason && <p role="alert" className="text-sm text-destructive">{state.fields.reason}</p>}</div>
            {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
            <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={pending} variant={decision === "REJECTED" ? "outline" : "default"}>{pending ? "Saving…" : decision === "APPROVED" ? "Approve request" : "Reject request"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
