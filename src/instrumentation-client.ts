import { setupInstallPrompt } from "@/lib/pwa";

if (window.isSecureContext && "serviceWorker" in navigator) {
  setupInstallPrompt();
  navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch((error) => {
    console.warn("PropAccess service worker registration failed", error);
  });
}
