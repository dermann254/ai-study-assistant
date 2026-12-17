"use client";

import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";

// Ensure worker URL is set correctly for Next.js public folder
pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

type Props = {
  url: string;
  pageNumber: number;
  zoom: number;
  fitToWidth: boolean;
  onPageCount?: (count: number) => void;
  onError?: (message: string) => void;
};

// Simple LRU cache for rendered page Data URLs: pageNumber -> Data URL
const renderedCache: Map<string, string> = new Map();
const CACHE_MAX_SIZE = 15;

// Check if error is a cancellation/abort error that should be silently ignored
function isCancellationError(err: unknown): boolean {
  if (!err) return false;
  // Check multiple properties since pdf.js exceptions may not stringify well
  const errObj = err as { name?: string; message?: string; toString?: () => string };
  const name = (errObj.name || "").toLowerCase();
  const message = (errObj.message || "").toLowerCase();
  const str = String(err).toLowerCase();
  const toString = (typeof errObj.toString === "function" ? errObj.toString() : "").toLowerCase();
  return (
    name.includes("cancel") ||
    name.includes("abort") ||
    message.includes("cancel") ||
    message.includes("abort") ||
    str.includes("cancel") ||
    str.includes("abort") ||
    toString.includes("cancel") ||
    toString.includes("abort")
  );
}

// Get a cached Data URL for a page, or empty string if not cached
function getCachedDataUrl(pageNumber: number): string {
  return renderedCache.get(String(pageNumber)) || "";
}
// Cache a Data URL for a page (evict oldest if over capacity)
function cacheDataUrl(pageNumber: number, dataUrl: string) {
  const key = String(pageNumber);
  // Remove existing entry if re-caching
  renderedCache.delete(key);
  renderedCache.set(key, dataUrl);
  // Evict oldest if over max size
  if (renderedCache.size > CACHE_MAX_SIZE) {
    const firstKey = Array.from(renderedCache.keys()).find(k => typeof k === 'string');
    if (firstKey) renderedCache.delete(firstKey);
  }
}

// Persistent PDF document ref - loaded once and kept in memory
export function PdfCanvasViewer({ url, pageNumber, zoom, fitToWidth, onPageCount, onError }: Props) {
  const pdfDocumentRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const persistentRenderTaskRef = useRef<{ promise: Promise<void>; cancel: () => void } | null>(null);
  const persistentCancelled = useRef(false);
  const renderCancelled = useRef<any>({ current: false });
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load PDF document ONLY ONCE when url changes, keep it in persistent ref
  useEffect(() => {
    persistentCancelled.current = false;
    // If document not already loaded for this URL
    if (pdfDocumentRef.current === null) {
      setLoading(true);
      setError(null);
      const loadingTask = pdfjsLib.getDocument({
        url,
        disableAutoFetch: true,
        disableStream: false,
      });
      loadingTask.promise
        .then((doc: unknown) => {
          if (persistentCancelled.current) {
            const destroyFn = (doc as { destroy?: unknown })?.destroy; if (typeof destroyFn === 'function') destroyFn();
            return;
          }
          pdfDocumentRef.current = doc as pdfjsLib.PDFDocumentProxy;
          setDocument(doc);
          if (onPageCount) {
            onPageCount((doc as { numPages: number }).numPages);
          }
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (persistentCancelled.current) return;
          if (!isCancellationError(err)) {
            const pdfError = (err as { message?: string }).message ? String((err as { message?: string }).message) : "Could not load PDF.";
            setError(pdfError);
            onError?.(pdfError);
          }
          setLoading(false);
        });
      // Store cleanup - will run when component unmounts or URL changes
      return () => {
        persistentCancelled.current = true;
        void loadingTask.destroy();
      };
    } else {
      // Document already loaded for this URL, just update state reference
      setDocument(pdfDocumentRef.current);
      setLoading(false);
    }
  }, [url]);

  // Render the page - uses persistent document, only changes pageNumber
  useEffect(() => {
    if (!pdfDocumentRef.current) {
      setLoading(true);
      setError("PDF not loaded yet");
      return; 
    }

    setLoading(true);
    setError(null);
    // Reset cancellation flag for the new render
    renderCancelled.current = false;

    // Check cache first for this page number + zoom
    const cachedDataUrl = getCachedDataUrl(pageNumber);
    if (cachedDataUrl) {
      // Use cached Data URL - create canvas from it
      const canvas = canvasRef.current!;
      const context = canvas.getContext("2d");
      if (context) {
        const img = new Image();
        img.onload = () => {
          canvas.width = img.width;
          canvas.height = img.height;
          canvas.style.width = `${Math.floor(img.width / (window.devicePixelRatio || 1))}px`;
          canvas.style.height = `${Math.floor(img.height / (window.devicePixelRatio || 1))}px`;
          context.drawImage(img, 0, 0);
          setLoading(false);
        };
        img.src = cachedDataUrl;
      }
      return; 
    }

    // Cache check missed - render the page from PDF
    const pagePromise = pdfDocumentRef.current!.getPage(pageNumber);
    pagePromise.then((page: any) => {
      if (renderCancelled.current) return;
      if (!page) {
        setLoading(false);
        return;
      }
      const dpr = window.devicePixelRatio || 1;
      // Get viewport once with appropriate scale
      let baseScale = zoom;
      if (fitToWidth) {
        // Use scale 1 to get natural dimensions, then fit to width
        const baseViewport = page.getViewport({ scale: 1 });
        const containerWidth = containerRef.current?.clientWidth ?? baseViewport.width;
        baseScale = (containerWidth / baseViewport.width) * dpr;
      }
      const viewport = page.getViewport({ scale: baseScale });
      const canvas = canvasRef.current!;
      const context = canvas.getContext("2d");
      if (!context) {
        setLoading(false);
        setError("Canvas not supported");
        onError?.("Canvas not supported");
        return;
      }
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
      canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
      const task = page.render({ canvasContext: context, viewport });
      persistentRenderTaskRef.current = task;
      // Wait for rendering to complete
      task.promise.then(() => {
        if (!renderCancelled.current && !persistentCancelled.current) {
          // Cache the Data URL for instant re-rendering
          const dataUrl = canvas.toDataURL("image/png");
          cacheDataUrl(pageNumber, dataUrl);
          setLoading(false);
        }
      })
        .catch((err: unknown) => {
          if (renderCancelled.current || persistentCancelled.current) return;
          // Silently ignore cancellation/abort errors - never show "Loading aborted" 
          if (isCancellationError(err)) return;
          const renderError = (err as { message?: string }).message ? String((err as { message?: string }).message) : "Could not render page.";
          setError(renderError);
          onError?.(renderError);
          setLoading(false);
        });
    }).catch((err: unknown) => {
      if (renderCancelled.current || persistentCancelled.current) return;
      // Silently ignore cancellation/abort errors during page fetch
      if (isCancellationError(err)) return;
      const pdfError = (err as { message?: string }).message ? String((err as { message?: string }).message) : "Could not load page.";
      if (!pdfError.includes("aborted") && !pdfError.includes("cancel")) {
        setError(pdfError);
        onError?.(pdfError);
      }
      setLoading(false);
    });

    return () => {
      renderCancelled.current = true;
      persistentCancelled.current = true;
      if (persistentRenderTaskRef.current) {
        try {
          persistentRenderTaskRef.current.cancel();
        } catch {
          // ignore - we handle this gracefully
        }
        persistentRenderTaskRef.current = null;
      }
    };
  }, [pageNumber, zoom, fitToWidth, containerRef.current?.clientWidth]);

  useEffect(() => {
    // Pre-fetch adjacent pages (N-1 and N+1) only when page number changes
    // Not on zoom or fitToWidth changes to avoid redundant renders
    if (!pdfDocumentRef.current) return;
    persistentCancelled.current = true;
    if (persistentRenderTaskRef.current) {
      try {
        persistentRenderTaskRef.current.cancel();
      } catch {
        // ignore
      }
      persistentRenderTaskRef.current = null;
    }
    // Only pre-fetch if we have a valid page number
    const currentPage = pageNumber;
    if (currentPage < 1) return;
    Promise.all([currentPage - 1, currentPage + 1].filter(n => n >= 1).map(n => {
      return pdfDocumentRef.current!.getPage(n).then((page: any) => {
        if (!page) return;
        const dpr = window.devicePixelRatio || 1;
        let baseScale = zoom;
        if (fitToWidth) {
          const baseViewport = page.getViewport({ scale: 1 });
          const containerWidth = containerRef.current?.clientWidth ?? baseViewport.width;
          baseScale = (containerWidth / baseViewport.width) * dpr;
        }
        const viewport = page.getViewport({ scale: baseScale });
        const canvas = globalThis.document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "white";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          page.render({ canvasContext: ctx, viewport }).promise.then(() => {
            const dataUrl = canvas.toDataURL("image/png");
            cacheDataUrl(n, dataUrl);
          }).catch((err: unknown) => {
            // Silently ignore cancellation errors during pre-fetch
            if (!isCancellationError(err)) {
              console.warn("Pre-fetch render error:", err);
            }
          });
        }
      }).catch(() => {});
    }));
  }, [pageNumber]);

  // Check if we have a cached Data URL for this page - if so, use it immediately
  const cachedDataUrl = getCachedDataUrl(pageNumber);

  // Render using cached Data URL if available (unconditionally called for Rules of Hooks)
  useEffect(() => {
    if (!cachedDataUrl) return;
    const canvas = canvasRef.current!;
    const context = canvas.getContext("2d");
    if (context) {
      const img = new Image();
      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        canvas.style.width = `${Math.floor(img.width / (window.devicePixelRatio || 1))}px`;
        canvas.style.height = `${Math.floor(img.height / (window.devicePixelRatio || 1))}px`;
        context.drawImage(img, 0, 0);
      };
      img.src = cachedDataUrl;
    }
  }, [cachedDataUrl]);

  if (error) {
    return (
      <div className="flex min-h-[420px] w-full items-center justify-center bg-[#525659] p-6 text-center text-sm text-surface">
        <div className="max-w-md rounded-xl border-2 border-ink bg-coral p-4 text-ink">
          <p className="font-bold">This PDF could not be opened.</p>
          <p className="mt-1 text-xs">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative flex min-h-[420px] w-full items-center justify-center overflow-auto bg-[#525659] p-3 lg:min-h-[68vh]">
      <canvas ref={canvasRef} className="shadow-hard" />
    </div>
  );
}