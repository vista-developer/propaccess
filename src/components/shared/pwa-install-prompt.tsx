"use client";

import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Share, ShieldCheck, SquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dismissInstall, getInstallOffer, subscribeToInstall } from "@/lib/pwa";

export function PwaInstallPrompt() {
  const pathname = usePathname();
  const offer = useSyncExternalStore(subscribeToInstall, getInstallOffer, () => null);
  const [instructions, setInstructions] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!offer || pathname === "/reset-password" || pathname === "/refresh") return null;

  async function install() {
    if (!offer || busy) return;
    if (offer === "ios") {
      setInstructions(true);
      return;
    }
    setBusy(true);
    try {
      await offer.prompt();
      await offer.userChoice;
      dismissInstall();
    } catch {
      setInstructions(true);
    } finally {
      setBusy(false);
    }
  }

  const bottom = pathname === "/"
    ? "bottom-[calc(1rem+env(safe-area-inset-bottom))]"
    : "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]";
  return (
    <aside
      data-install-prompt
      aria-label="Install PropAccess"
      className={`fixed inset-x-3 z-40 mx-auto max-h-[70dvh] max-w-md overflow-y-auto border border-primary bg-primary p-3 text-primary-foreground shadow-md motion-safe:animate-in motion-safe:slide-in-from-bottom-4 ${bottom}`}
    >
      <div className="flex items-center gap-2">
        <span className="grid size-10 shrink-0 place-items-center bg-background text-primary max-[360px]:hidden">
          <ShieldCheck aria-hidden className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Install PropAccess</p>
          <p className="mt-0.5 text-xs">Open from your home screen.</p>
        </div>
        {!instructions && <Button type="button" variant="secondary" size="lg" className="px-3 tracking-normal normal-case"
          disabled={busy} onClick={install}>Install</Button>}
        <Button type="button" aria-label="Dismiss install prompt" variant="ghost" size="icon-lg"
          className="hover:bg-primary-foreground/15 hover:text-primary-foreground" onClick={dismissInstall}>
          <X aria-hidden className="size-5" />
        </Button>
      </div>
      {instructions && (
        <div role="status" className="mt-3 grid gap-3 bg-card p-3 text-sm text-card-foreground">
          {offer === "ios" ? <>
            <p className="flex items-center gap-3">
              <Share aria-hidden className="size-5 shrink-0 text-primary" />
              <span>Open this page in Safari and tap <strong>Share</strong>.</span>
            </p>
            <p className="flex items-center gap-3">
              <SquarePlus aria-hidden className="size-5 shrink-0 text-primary" />
              <span>Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</span>
            </p>
          </> : <p>Open your browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>}
          <Button type="button" variant="outline" size="lg" onClick={dismissInstall}>Got it</Button>
        </div>
      )}
    </aside>
  );
}
