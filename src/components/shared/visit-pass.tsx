"use client";

import { useEffect, useRef, useState } from "react";
import { Download, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/format-date";
import { encodeVisitPass } from "@/lib/validators/access";
import type { RequestRow } from "./access-request-row";

export function VisitPass({ request }: { request: RequestRow }) {
  if (!request.passPin) return null;
  return (
    <Dialog>
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Visit code</p>
          <p className="font-mono font-semibold tracking-wider">{request.passPin}</p>
        </div>
        <DialogTrigger render={<Button type="button" variant="outline" size="sm" />}>
          <QrCode aria-hidden /> Show QR
        </DialogTrigger>
      </div>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader className="pr-8">
          <DialogTitle>Visit pass</DialogTitle>
          <DialogDescription>Show this QR or give the visit code at check-in.</DialogDescription>
        </DialogHeader>
        <div className="grid justify-items-center gap-1 text-center [overflow-wrap:anywhere]">
          <p className="text-base font-semibold">{request.visitorName}</p>
          <p>{request.property.building} · Unit {request.property.unitNo}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(request.startAt)} – {formatDateTime(request.endAt)}</p>
        </div>
        <PassImage requestId={request.id} pin={request.passPin} />
      </DialogContent>
    </Dialog>
  );
}

function PassImage({ requestId, pin }: { requestId: string; pin: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  useEffect(() => {
    let cancelled = false;
    async function draw() {
      const { default: qr } = await import("qrcode");
      const image = await qr.toCanvas(encodeVisitPass(requestId, pin), { scale: 12, margin: 4, errorCorrectionLevel: "M" });
      const target = canvas.current;
      if (cancelled || !target) return;
      target.width = image.width;
      target.height = image.height + 106;
      const ctx = target.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      // Extend the QR's white margin for a readable fallback code in the downloaded PNG.
      ctx.drawImage(image, 0, 0);
      ctx.drawImage(image, 0, 0, image.width, 1, 0, image.height, image.width, 106);
      ctx.textAlign = "center";
      ctx.font = "24px sans-serif";
      ctx.fillText("PropAccess visit code", image.width / 2, image.height + 18);
      ctx.font = "bold 48px monospace";
      ctx.fillText(pin, image.width / 2, image.height + 75);
      setStatus("ready");
    }
    void draw().catch(() => { if (!cancelled) setStatus("failed"); });
    return () => { cancelled = true; };
  }, [requestId, pin]);

  return (
    <div className="grid justify-items-center gap-4">
      <canvas ref={canvas} hidden={status !== "ready"} className="w-full max-w-64 border"
        role="img" aria-label={`Visit QR and visit code ${pin}`} />
      {status !== "ready" && <p role="status">{status === "loading" ? "Preparing pass..." : "QR unavailable. Use visit code " + pin}</p>}
      <Button type="button" disabled={status !== "ready"} onClick={() => {
        if (!canvas.current) return;
        const link = document.createElement("a");
        link.href = canvas.current.toDataURL("image/png");
        link.download = "propaccess-visit-pass.png";
        link.click();
      }}><Download aria-hidden /> Download pass</Button>
    </div>
  );
}
