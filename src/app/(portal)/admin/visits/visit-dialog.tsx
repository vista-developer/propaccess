"use client";

import { startTransition, useActionState, useState, useTransition } from "react";
import { LogIn, LogOut, ScanLine } from "lucide-react";
import { useDispatch } from "react-redux";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/lib/format-date";
import { parseVisitPass } from "@/lib/validators/access";
import { registryApi } from "@/store/registry-api";
import { checkInAction, checkOutAction, lookupVisitAction, type VisitMatch } from "../../workflow-actions";
import { VisitScanner } from "./visit-scanner";

type Props = { mode: "in" | "out"; requestId: string; visitorName: string } | { mode: "lookup" };
type Verified = VisitMatch & { pin: string };

export function VisitDialog(props: Props) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const dispatch = useDispatch();
  const quick = props.mode === "lookup";
  const checkout = props.mode === "out";
  return (
    <>
      <Button type="button" size={quick ? "default" : "sm"}
        onClick={() => { setMessage(""); setOpen(true); }}>
        {quick ? <ScanLine aria-hidden /> : checkout ? <LogOut aria-hidden /> : <LogIn aria-hidden />}
        {quick ? "Scan or enter code" : checkout ? "Check out" : "Check in"}
      </Button>
      {message && <p role="status" className="basis-full text-sm [overflow-wrap:anywhere]">{message}</p>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          {open && <VisitForm target={props} close={() => setOpen(false)} saved={name => {
            dispatch(registryApi.util.invalidateTags(["Workflow"]));
            if (quick) setMessage(name + " checked in.");
            setOpen(false);
          }} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function VisitForm({ target, close, saved }: { target: Props; close: () => void; saved: (name: string) => void }) {
  const [verified, setVerified] = useState<Verified>();
  const checkout = target.mode === "out";
  const [state, save, pending] = useActionState(async (previous: Awaited<ReturnType<typeof checkInAction>>, form: FormData) => {
    const result = await (checkout ? checkOutAction : checkInAction)(previous, form);
    if (result.saved) saved(verified?.visitorName ?? "");
    return result;
  }, {});
  const selected = target.mode === "lookup" ? undefined : target;
  const label = checkout ? "Check out" : "Check in";
  const requestId = verified?.id ?? selected?.requestId;
  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle>{label} visitor</DialogTitle>
        <DialogDescription className="[overflow-wrap:anywhere]">
          {verified ? "Confirm the visitor’s identity and destination before checking in." :
            selected?.visitorName ?? "Scan the visit pass or enter the eight-digit code."}
        </DialogDescription>
      </DialogHeader>
      {!checkout && !verified ? <VisitLookup requestId={requestId} onMatch={setVerified} /> : (
        <form className="grid gap-4" onSubmit={event => {
          event.preventDefault();
          if (pending) return;
          const form = new FormData(event.currentTarget);
          if (verified) form.set("pin", verified.pin);
          startTransition(() => save(form));
        }}>
          <input type="hidden" name="requestId" value={requestId} />
          {verified ? (
            <>
              <div className="grid gap-1 bg-muted p-3 [overflow-wrap:anywhere]">
                <p className="text-base font-semibold">{verified.visitorName}</p>
                <p>{verified.property.building} · Unit {verified.property.unitNo}</p>
                <p className="text-xs">{formatDateTime(verified.startAt)} – {formatDateTime(verified.endAt)}</p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="visitor-id">Visitor ID reference</Label>
                <Input id="visitor-id" name="visitorIdRef" maxLength={120} required aria-invalid={!!state.fields?.visitorIdRef} />
                {state.fields?.visitorIdRef && <p role="alert" className="text-sm text-destructive">{state.fields.visitorIdRef}</p>}
              </div>
            </>
          ) : (
            <div className="grid gap-2">
              <Label htmlFor="visit-outcome">Outcome</Label>
              <Input id="visit-outcome" name="outcome" maxLength={500} required aria-invalid={!!state.fields?.outcome} />
              {state.fields?.outcome && <p role="alert" className="text-sm text-destructive">{state.fields.outcome}</p>}
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="visit-notes">Notes (optional)</Label>
            <Textarea id="visit-notes" name="notes" maxLength={1000} />
          </div>
          {(state.message || state.fields?.pin) && <p role="alert" className="text-sm text-destructive">{state.message || state.fields?.pin}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Saving..." : label}</Button>
          </DialogFooter>
        </form>
      )}
    </>
  );
}

function VisitLookup({ requestId, onMatch }: { requestId?: string; onMatch: (visit: Verified) => void }) {
  const [scanning, setScanning] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  function find(pin: string, id?: string) {
    const form = new FormData();
    form.set("pin", pin);
    if (id) form.set("requestId", id);
    setError("");
    start(async () => {
      try {
        const result = await lookupVisitAction(form);
        if ("match" in result) onMatch({ ...result.match, pin });
        else setError(result.error);
      } catch {
        setError("Could not verify the pass. Try again.");
      }
    });
  }

  if (scanning) return <VisitScanner onStop={message => { setScanning(false); setError(message ?? ""); }}
    onScan={value => {
      setScanning(false);
      const pass = parseVisitPass(value);
      if (!pass) return setError("This is not a PropAccess visit QR. Scan again or enter the code.");
      if (requestId && pass.requestId !== requestId) return setError("This pass belongs to a different visit.");
      find(pass.pin, pass.requestId);
    }} />;

  return (
    <form className="grid gap-4" onSubmit={event => {
      event.preventDefault();
      if (!pending) find(String(new FormData(event.currentTarget).get("pin")), requestId);
    }}>
      <Button type="button" variant="outline" disabled={pending} onClick={() => setScanning(true)}>
        <ScanLine aria-hidden /> Scan QR code
      </Button>
      <div className="grid gap-2">
        <Label htmlFor="visit-code">Visit code</Label>
        <Input id="visit-code" name="pin" type="password" autoComplete="off" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} required
          className="h-11 border-input px-3 font-mono tracking-widest" aria-invalid={!!error} />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Checking..." : "Verify code"}</Button>
    </form>
  );
}
