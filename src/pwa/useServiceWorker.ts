"use client";

import { useCallback, useEffect, useState } from "react";

const SERVICE_WORKER_URL = "/sw.js";

/**
 * Registers the service worker that keeps the app available offline.
 * A new version is downloaded in the background but only takes over when
 * `applyUpdate` is called, so a running game is never reloaded unasked.
 */
export function useServiceWorker() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    // The worker only exists in the built app; in development it would serve stale files.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let active = true;

    const watch = (worker: ServiceWorker | null) => {
      if (!worker) return;
      const report = () => {
        // "installed" with an existing controller means: an update is ready and waiting.
        if (active && worker.state === "installed" && navigator.serviceWorker.controller) setWaiting(worker);
      };
      report();
      worker.addEventListener("statechange", report);
    };

    let registration: ServiceWorkerRegistration | undefined;
    navigator.serviceWorker
      .register(SERVICE_WORKER_URL)
      .then((result) => {
        registration = result;
        watch(result.waiting);
        result.addEventListener("updatefound", () => watch(result.installing));
      })
      .catch(() => {
        // Without a service worker the app still works, just not offline.
      });

    // An installed app can stay open for days, so look for updates when it comes back to the front.
    const checkForUpdate = () => {
      if (document.visibilityState === "visible") registration?.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", checkForUpdate);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", checkForUpdate);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    if (!waiting) return;
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
    waiting.postMessage("activate");
  }, [waiting]);

  return { updateReady: waiting !== null, applyUpdate };
}
