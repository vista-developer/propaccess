import { afterEach, expect, it, vi } from "vitest";

async function loadPrompt(userAgent: string, standalone = false, dismissed = false) {
  vi.resetModules();
  vi.useFakeTimers();
  const sessionStorage = { getItem: () => dismissed ? "1" : null, setItem: vi.fn() };
  const browser = Object.assign(new EventTarget(), {
    sessionStorage,
    matchMedia: () => Object.assign(new EventTarget(), { matches: standalone }),
  });
  vi.stubGlobal("window", browser);
  vi.stubGlobal("navigator", { userAgent });
  const pwa = await import("./pwa");
  pwa.setupInstallPrompt();
  return pwa;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("retains the Android prompt for hydration and clears it on installation", async () => {
  const pwa = await loadPrompt("Android");
  const prompt = new Event("beforeinstallprompt", { cancelable: true });
  window.dispatchEvent(prompt);
  expect(prompt.defaultPrevented).toBe(true);
  expect(pwa.getInstallOffer()).toBe(prompt);
  const listener = vi.fn();
  const unsubscribe = pwa.subscribeToInstall(listener);
  window.dispatchEvent(new Event("appinstalled"));
  expect(listener).toHaveBeenCalledOnce();
  expect(pwa.getInstallOffer()).toBeNull();
  unsubscribe();
});

it("delays the iOS prompt and remembers dismissal for the session", async () => {
  const pwa = await loadPrompt("iPhone");
  vi.advanceTimersByTime(2499);
  expect(pwa.getInstallOffer()).toBeNull();
  vi.advanceTimersByTime(1);
  expect(pwa.getInstallOffer()).toBe("ios");
  pwa.dismissInstall();
  expect(pwa.getInstallOffer()).toBeNull();
  expect(window.sessionStorage.setItem).toHaveBeenCalledWith("propaccess:install-dismissed", "1");
});

it.each([
  ["Desktop", false, false],
  ["Android", true, false],
  ["iPhone", true, false],
  ["iPad", false, true],
  ["Android", false, true],
] as const)("suppresses the offer on %s (standalone %s, dismissed %s)", async (ua, standalone, dismissed) => {
  const pwa = await loadPrompt(ua, standalone, dismissed);
  window.dispatchEvent(new Event("beforeinstallprompt"));
  vi.advanceTimersByTime(3000);
  expect(pwa.getInstallOffer()).toBeNull();
});
