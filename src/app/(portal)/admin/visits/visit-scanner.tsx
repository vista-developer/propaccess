"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";

export function VisitScanner({ onScan, onStop }: {
  onScan: (value: string) => void;
  onStop: (message?: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const scanned = useEffectEvent(onScan);
  const stop = useEffectEvent(onStop);

  useEffect(() => {
    const preview = video.current;
    if (!preview) return;
    let closed = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;

    function release() {
      closed = true;
      clearInterval(timer);
      stream?.getTracks().forEach(track => track.stop());
      if (preview) preview.srcObject = null;
    }

    async function start(camera: HTMLVideoElement) {
      if (!navigator.mediaDevices?.getUserMedia) {
        stop("Camera access requires HTTPS and a supported browser. Enter the visit code instead.");
        return;
      }
      const { default: decode } = await import("jsqr");
      if (closed) return;
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      if (closed) return release();
      camera.srcObject = stream;
      await camera.play();
      if (closed) return;
      const frame = document.createElement("canvas");
      const context = frame.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Camera preview unavailable");
      timer = setInterval(() => {
        if (camera.readyState < 2 || !camera.videoWidth || !camera.videoHeight) return;
        const scale = Math.min(1, 720 / Math.max(camera.videoWidth, camera.videoHeight));
        frame.width = Math.round(camera.videoWidth * scale);
        frame.height = Math.round(camera.videoHeight * scale);
        context.drawImage(camera, 0, 0, frame.width, frame.height);
        const pixels = context.getImageData(0, 0, frame.width, frame.height);
        const result = decode(pixels.data, frame.width, frame.height, { inversionAttempts: "dontInvert" });
        if (result) {
          release();
          scanned(result.data);
        }
      }, 180);
    }

    void start(preview).catch(() => {
      if (closed) return;
      release();
      stop("Camera unavailable. Allow camera access or enter the visit code.");
    });
    return release;
  }, []);

  return (
    <div className="grid gap-3">
      <video ref={video} muted playsInline aria-label="Visit QR scanner" className="aspect-square max-h-[45dvh] w-full bg-muted object-contain" />
      <Button type="button" size="lg" variant="outline" onClick={() => onStop()}>
        <Keyboard aria-hidden /> Enter code instead
      </Button>
    </div>
  );
}
