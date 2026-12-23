"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js in production and asks it to save the files this page has
 * loaded. This lets the browser reload the page while the network is off.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    let cancelled = false;

    async function setup() {
      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        const registration = await navigator.serviceWorker.ready;
        const worker = registration.active;
        if (!worker || cancelled) return;

        // Collect the files this page already loaded: page, scripts, styles,
        // cover images, the library list request, and the PDF.js worker.
        const urls = new Set<string>([window.location.pathname + window.location.search]);
        urls.add("/pdf.worker.min.mjs");
        for (const entry of performance.getEntriesByType("resource") as PerformanceResourceTiming[]) {
          try {
            const url = new URL(entry.name);
            if (url.origin === window.location.origin) urls.add(url.pathname + url.search);
          } catch {
            // Ignore a malformed URL.
          }
        }
        worker.postMessage({ type: "CACHE_PAGE_FILES", urls: [...urls] });
      } catch {
        // The service worker is an extra; the app still works without it.
      }
    }

    if (document.readyState === "complete") void setup();
    else window.addEventListener("load", () => void setup(), { once: true });

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
