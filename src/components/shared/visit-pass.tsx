"use client";

import { useEffect, useRef, useState } from "react";
import { Download, MessageCircle, QrCode, Share2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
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
      <DialogContent className="max-h-[90dvh] grid-cols-1 gap-4 overflow-y-auto p-5">
        <DialogHeader className="pr-8">
          <DialogTitle>Visit pass</DialogTitle>
          <DialogDescription>Show this QR or give the visit code at check-in.</DialogDescription>
        </DialogHeader>
        <div className="grid justify-items-center gap-1 text-center [overflow-wrap:anywhere]">
          <p className="text-base font-semibold">{request.visitorName}</p>
          {request.agentCompany && <p className="text-sm text-muted-foreground">{request.agentCompany}</p>}
          <p>{request.property.building} · Unit {request.property.unitNo}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(request.startAt)} – {formatDateTime(request.endAt)}</p>
        </div>
        <PassImage key={request.id} requestId={request.id} pin={request.passPin} phone={request.visitorPhone} />
      </DialogContent>
    </Dialog>
  );
}

const passName = "propaccess-visit-pass.png";

function PassImage({ requestId, pin, phone }: { requestId: string; pin: string; phone: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [shareFile, setShareFile] = useState<File>();
  const [sharing, setSharing] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);
  const chat = phone && /^\+[1-9]\d{6,14}$/.test(phone) ? "https://wa.me/" + phone.slice(1) : null;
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
      // Prepare the PNG before the click so native sharing retains user activation.
      target.toBlob(blob => {
        if (cancelled) return;
        if (blob && typeof navigator.share === "function" && typeof navigator.canShare === "function") {
          try {
            const file = new File([blob], passName, { type: "image/png" });
            if (navigator.canShare({ files: [file] })) setShareFile(file);
          } catch {
            // Some embedded browsers expose the API but block file sharing.
          }
        }
        setStatus("ready");
      }, "image/png");
    }
    void draw().catch(() => { if (!cancelled) setStatus("failed"); });
    return () => { cancelled = true; };
  }, [requestId, pin]);

  async function sharePass() {
    if (!shareFile || sharing) return;
    setSharing(true);
    try {
      await navigator.share({ files: [shareFile] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setShareFailed(true);
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="grid min-w-0 justify-items-center gap-3">
      <canvas ref={canvas} hidden={status !== "ready"} className="w-full max-w-64 border"
        role="img" aria-label={`Visit QR and visit code ${pin}`} />
      {status !== "ready" && <p role="status">{status === "loading" ? "Preparing pass..." : "QR unavailable. Use visit code " + pin}</p>}
      {status === "ready" && <>
        <div className="flex w-full flex-wrap gap-2 [&>*]:flex-1 [&>*]:px-3 [&>*]:text-sm [&>*]:tracking-normal [&>*]:normal-case">
          {shareFile && !shareFailed && (
            <Button type="button" size="lg" disabled={sharing} onClick={sharePass}>
              <Share2 aria-hidden /> Share pass
            </Button>
          )}
          <Button type="button" variant="outline" size="lg" onClick={() => {
            if (!canvas.current) return;
            const link = document.createElement("a");
            link.href = canvas.current.toDataURL("image/png");
            link.download = passName;
            link.click();
          }}><Download aria-hidden /> Download</Button>
          {(!shareFile || shareFailed) && chat && (
            <a href={chat} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg" })}>
              <MessageCircle aria-hidden /> Open WhatsApp
            </a>
          )}
        </div>
        <p role="status" className="text-center text-xs text-muted-foreground">
          {shareFile && !shareFailed ? "Choose WhatsApp in the share menu to send the QR and visit code."
            : (shareFailed ? "Sharing failed. " : "") + (chat
              ? "Download the pass, then attach it in the agent’s WhatsApp chat."
              : "Download the pass and attach it in WhatsApp.")}
        </p>
      </>}
    </div>
  );
}
