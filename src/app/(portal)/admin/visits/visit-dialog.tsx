"use client";

import { startTransition, useActionState, useState } from "react";
import { LogIn, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { checkInAction, checkOutAction } from "../../workflow-actions";
import { useDispatch } from "react-redux";
import { registryApi } from "@/store/registry-api";

export function VisitDialog({ requestId, visitorName, mode }: { requestId: string; visitorName: string; mode: "in" | "out" }) {
  const [open, setOpen] = useState(false);
  const dispatch = useDispatch();
  const [state, save, pending] = useActionState(async (previous: Awaited<ReturnType<typeof checkInAction>>, form: FormData) => {
    const result = await (mode === "in" ? checkInAction : checkOutAction)(previous, form);
    if (result.saved) { dispatch(registryApi.util.invalidateTags(["Workflow"])); setOpen(false); }
    return result;
  }, {});
  const label = mode === "in" ? "Check in" : "Check out";
  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>{mode === "in" ? <LogIn aria-hidden="true" /> : <LogOut aria-hidden="true" />}{label}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{label} visitor</DialogTitle><DialogDescription>{visitorName}</DialogDescription></DialogHeader>
          <form className="grid gap-4" onSubmit={(event) => {
            event.preventDefault();
            if (pending) return;
            const form = new FormData(event.currentTarget);
            startTransition(() => save(form));
          }}>
            <input type="hidden" name="requestId" value={requestId} />
            {mode === "in" && <div className="grid gap-2">
              <Label htmlFor={`visit-pin-${requestId}`}>Visit PIN</Label>
              <Input id={`visit-pin-${requestId}`} name="pin" type="password" autoComplete="off" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} required
                aria-invalid={!!state.fields?.pin} aria-describedby={state.fields?.pin ? `visit-pin-error-${requestId}` : undefined} />
              {state.fields?.pin && <p id={`visit-pin-error-${requestId}`} role="alert" className="text-sm text-destructive">{state.fields.pin}</p>}
            </div>}
            {mode === "in" ? <div className="grid gap-2"><Label htmlFor={`visitor-id-${requestId}`}>Visitor ID reference</Label><Input id={`visitor-id-${requestId}`} name="visitorIdRef" maxLength={120} required aria-invalid={!!state.fields?.visitorIdRef} />{state.fields?.visitorIdRef && <p role="alert" className="text-sm text-destructive">{state.fields.visitorIdRef}</p>}</div>
              : <div className="grid gap-2"><Label htmlFor={`visit-outcome-${requestId}`}>Outcome</Label><Input id={`visit-outcome-${requestId}`} name="outcome" maxLength={500} required aria-invalid={!!state.fields?.outcome} />{state.fields?.outcome && <p role="alert" className="text-sm text-destructive">{state.fields.outcome}</p>}</div>}
            <div className="grid gap-2"><Label htmlFor={`visit-notes-${requestId}`}>Notes (optional)</Label><Textarea id={`visit-notes-${requestId}`} name="notes" maxLength={1000} /></div>
            {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
            <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? "Saving…" : label}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
