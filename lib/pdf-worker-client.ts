"use client";

import * as pdfjsLib from "pdfjs-dist";
import { getAsset, saveAsset } from "@/lib/offline-storage";

/** Worker file served from /public (copied from pdfjs-dist on build). */
export const PDF_WORKER_URL = "/pdf.worker.min.mjs";

/**
 * Cache key includes the PDF.js version so an app update never reuses a worker
 * from an older pdfjs-dist build.
 */
const WORKER_CACHE_KEY = `pdf-worker:${pdfjsLib.version}`;

let workerBlobUrl: string | null = null;
let preparing: Promise<void> | null = null;

async function fetchWorkerSource(): Promise<string | null> {
  try {
    // Bypass the HTTP cache so an app update never picks up an old worker.
    const res = await fetch(PDF_WORKER_URL, { cache: "no-store" });
    if (!res.ok) return null;
    const text = await res.text();
    return text.length > 1024 ? text : null;
  } catch {
    return null;
  }
}

/**
 * Download the PDF.js worker once and keep it on this device. Safe to call
 * while offline (it then does nothing).
 */
export async function cachePdfWorker(): Promise<void> {
  try {
    const existing = await getAsset(WORKER_CACHE_KEY);
    if (existing) return;
    const source = await fetchWorkerSource();
    if (source) await saveAsset(WORKER_CACHE_KEY, source);
  } catch {
    // Ignore: the reader still tries the server worker if nothing is cached.
  }
}

/**
 * Point PDF.js at a worker it can load without the network.
 *
 * The saved worker source is turned into a blob URL, so opening a downloaded
 * book with the network off does not request the worker from the server.
 * If no copy is on the device yet, download one now (needs a network).
 */
export async function ensurePdfWorker(): Promise<void> {
  if (workerBlobUrl) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerBlobUrl;
    return;
  }
  if (!preparing) {
    preparing = (async () => {
      let source = await getAsset(WORKER_CACHE_KEY);
      if (!source) {
        const fetched = await fetchWorkerSource();
        if (fetched) {
          source = fetched;
          await saveAsset(WORKER_CACHE_KEY, fetched);
        }
      }
      if (source) {
        workerBlobUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerBlobUrl;
      } else {
        // Last resort: load the worker from the server (needs a network).
        pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;
      }
    })().finally(() => {
      preparing = null;
    });
  }
  await preparing;
}
