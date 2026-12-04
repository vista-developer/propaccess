"use client";

import { useActionState, useState } from "react";
import { Check, X } from "lucide-react";
import { useDispatch } from "react-redux";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { NocActionState } from "@/lib/validators/noc";
import { registryApi } from "@/store/registry-api";
import { reviewNocAction } from "../../noc-actions";

export function NocReviewDialog({ id, type }: { id: string; type: string }) {
  const [decision, setDecision] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-wrap items-start gap-2">
      <Button type="button" size="lg" onClick={() => { setDecision("APPROVED"); setOpen(true); }}><Check aria-hidden="true" /> Approve</Button>
      <Button type="button" size="lg" variant="outline" onClick={() => { setDecision("REJECTED"); setOpen(true); }}><X aria-hidden="true" /> Reject</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          {open && <ReviewForm id={id} type={type} decision={decision} close={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReviewForm({ id, type, decision, close }: { id: string; type: string; decision: "APPROVED" | "REJECTED"; close: () => void }) {
  const dispatch = useDispatch();
  const [notes, setNotes] = useState("");
  const [state, save, pending] = useActionState(async (previous: NocActionState, form: FormData) => {
    const result = await reviewNocAction(previous, form);
    if (result.saved) {
      dispatch(registryApi.util.invalidateTags(["Nocs"]));
      close();
    }
    return result;
  }, {});
  const reject = decision === "REJECTED";
  const title = reject ? "Reject NOC request" : "Approve NOC request";

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{type}</DialogDescription>
      </DialogHeader>
      <form action={save} className="grid gap-4">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="decision" value={decision} />
        <div className="grid gap-2">
          <Label htmlFor="noc-review-notes">{reject ? "Rejection reason" : "Review notes (optional)"}</Label>
          <Textarea id="noc-review-notes" name="notes" value={notes} onChange={(event) => setNotes(event.currentTarget.value)}
            maxLength={1000} required={reject} aria-invalid={!!state.fields?.notes} aria-describedby={state.fields?.notes ? "noc-review-notes-error" : undefined} />
          {state.fields?.notes && <p id="noc-review-notes-error" role="alert" className="text-sm text-destructive">{state.fields.notes}</p>}
        </div>
        {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" size="lg" onClick={close} disabled={pending}>Cancel</Button>
          <Button type="submit" size="lg" variant={reject ? "outline" : "default"} disabled={pending}>{pending ? "Saving…" : title}</Button>
        </DialogFooter>
      </form>
    </>
  );
}
