type InstallEvent = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type InstallOffer = InstallEvent | "ios" | null;
const dismissalKey = "propaccess:install-dismissed";
const listeners = new Set<() => void>();
let offer: InstallOffer = null;
let dismissed = false;

export function getInstallOffer() {
  return offer;
}

export function subscribeToInstall(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function publish(next: InstallOffer) {
  offer = next;
  for (const listener of listeners) listener();
}

export function dismissInstall() {
  dismissed = true;
  publish(null);
  try {
    window.sessionStorage.setItem(dismissalKey, "1");
  } catch {
    // Storage may be blocked. The in-memory flag still covers client navigation.
  }
}

// Capture the browser's one-use event even if React hasn't hydrated yet.
export function setupInstallPrompt() {
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!ios && !/Android/i.test(navigator.userAgent)) return;

  const standalone = window.matchMedia("(display-mode: standalone)");
  if (standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone) return;
  try {
    dismissed = window.sessionStorage.getItem(dismissalKey) === "1";
  } catch {
    // Private browsing may disable session storage.
  }

  window.addEventListener("appinstalled", dismissInstall);
  standalone.addEventListener("change", () => {
    if (standalone.matches) dismissInstall();
  });

  if (ios) {
    setTimeout(() => {
      if (!dismissed) publish("ios");
    }, 2500);
  } else {
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      if (!dismissed) publish(event as InstallEvent);
    });
  }
}
