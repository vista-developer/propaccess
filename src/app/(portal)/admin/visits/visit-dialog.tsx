"use client";

import { startTransition, useActionState, useState, useTransition } from "react";
import { LoaderCircle, LogIn, LogOut, ScanLine } from "lucide-react";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { parseVisitPass } from "@/lib/validators/access";
import { registryApi } from "@/store/registry-api";
import { checkInAction, checkOutAction } from "../../workflow-actions";
import { VisitScanner } from "./visit-scanner";

type Props = { mode: "in" | "out"; requestId: string; visitorName: string } | { mode: "lookup" };
const checkInToast = "visit-check-in";

export function VisitDialog(props: Props) {
  const [open, setOpen] = useState(false);
  const dispatch = useDispatch();
  const quick = props.mode === "lookup";
  const checkout = props.mode === "out";
  function saved(visitorName?: string) {
    setOpen(false);
    dispatch(registryApi.util.invalidateTags(["Workflow"]));
    if (visitorName) toast.success(visitorName + " checked in successfully.", { id: checkInToast });
  }

  return (
    <Dialog open={open} onOpenChange={next => {
      if (next) toast.dismiss(checkInToast);
      setOpen(next);
    }}>
      <DialogTrigger render={<Button type="button" size={quick ? "default" : "sm"} />}>
        {quick ? <ScanLine aria-hidden /> : checkout ? <LogOut aria-hidden /> : <LogIn aria-hidden />}
        {quick ? "Scan or enter code" : checkout ? "Check out" : "Check in"}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader className="pr-8">
          <DialogTitle>{checkout ? "Check out visitor" : "Check in visitor"}</DialogTitle>
          <DialogDescription className="[overflow-wrap:anywhere]">
            {!quick && props.visitorName}{!quick && !checkout && " · "}
            {!checkout && "Scan the QR or submit the eight-digit code to check in immediately."}
          </DialogDescription>
        </DialogHeader>
        {open && (checkout
          ? <CheckOutForm requestId={props.requestId} close={() => setOpen(false)} saved={saved} />
          : <CheckInForm requestId={quick ? undefined : props.requestId} saved={saved} />)}
      </DialogContent>
    </Dialog>
  );
}

function CheckOutForm({ requestId, close, saved }: { requestId: string; close: () => void; saved: () => void }) {
  const [state, save, pending] = useActionState(async (previous: Awaited<ReturnType<typeof checkOutAction>>, form: FormData) => {
    const result = await checkOutAction(previous, form);
    if (result.saved) saved();
    return result;
  }, {});

  return (
    <form className="grid gap-4" onSubmit={event => {
      event.preventDefault();
      if (pending) return;
      const form = new FormData(event.currentTarget);
      startTransition(() => save(form));
    }}>
      <input type="hidden" name="requestId" value={requestId} />
      <div className="grid gap-2">
        <Label htmlFor="visit-outcome">Outcome</Label>
        <Input id="visit-outcome" name="outcome" maxLength={500} required aria-invalid={!!state.fields?.outcome} />
        {state.fields?.outcome && <p role="alert" className="text-sm text-destructive">{state.fields.outcome}</p>}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="visit-notes">Notes (optional)</Label>
        <Textarea id="visit-notes" name="notes" maxLength={1000} />
      </div>
      {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Check out"}</Button>
      </DialogFooter>
    </form>
  );
}

function CheckInForm({ requestId, saved }: { requestId?: string; saved: (name: string) => void }) {
  const [scanning, setScanning] = useState(true);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  function checkIn(pin: string, id?: string) {
    if (pending) return;
    const form = new FormData();
    form.set("pin", pin);
    if (id) form.set("requestId", id);
    setError("");
    start(async () => {
      try {
        const result = await checkInAction(form);
        if ("error" in result) setError(result.error);
        else saved(result.visitorName);
      } catch {
        setError("Could not confirm check-in. Check the visits list before trying again.");
      }
    });
  }

  if (pending) return (
    <p role="status" className="flex items-center justify-center gap-2 py-8 text-sm">
      <LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" /> Checking in…
    </p>
  );

  if (scanning) return <VisitScanner onStop={message => { setScanning(false); setError(message ?? ""); }}
    onScan={value => {
      setScanning(false);
      const pass = parseVisitPass(value);
      if (!pass) return setError("This is not a PropAccess visit QR. Scan again or enter the code.");
      if (requestId && pass.requestId !== requestId) return setError("This pass belongs to a different visit.");
      checkIn(pass.pin, pass.requestId);
    }} />;

  return (
    <form className="grid gap-4" onSubmit={event => {
      event.preventDefault();
      checkIn(String(new FormData(event.currentTarget).get("pin")), requestId);
    }}>
      <div className="grid gap-2">
        <Label htmlFor="visit-code">Visit code</Label>
        <Input id="visit-code" name="pin" type="password" autoComplete="off" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} required
          className="h-11 border-input px-3 font-mono tracking-widest" aria-invalid={!!error} />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <Button type="submit" size="lg"><LogIn aria-hidden /> Check in</Button>
      <Button type="button" size="lg" variant="outline" onClick={() => { setError(""); setScanning(true); }}>
        <ScanLine aria-hidden /> Scan QR instead
      </Button>
    </form>
  );
}
