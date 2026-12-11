"use client";

import { useCallback, useEffect, useState } from "react";

/** Chromium's install event; not part of the standard DOM types. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPadOS reports itself as a Mac, so touch support tells them apart. */
function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export type InstallMethod = "prompt" | "ios-manual" | "none";

/**
 * How the app can be installed here: by the browser's own prompt, by hand
 * via the iOS share menu, or not at all (already installed or unsupported).
 */
export function useInstall() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  // Rendered in the browser only, so reading the device here is safe.
  const [needsManualSteps] = useState(() => isIos() && !isStandalone());

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault(); // keep the browser's banner back until the player asks
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setPromptEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = useCallback(() => {
    promptEvent?.prompt().catch(() => {});
    setPromptEvent(null); // a prompt event can be used once
  }, [promptEvent]);

  const method: InstallMethod = promptEvent ? "prompt" : needsManualSteps ? "ios-manual" : "none";
  return { method, install };
}
