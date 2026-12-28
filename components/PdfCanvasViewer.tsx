"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { ensurePdfWorker } from "@/lib/pdf-worker-client";

const PDF_ASSET_OPTIONS = {
  wasmUrl: "/pdf-wasm/",
  cMapUrl: "/pdf-cmaps/",
  cMapPacked: true,
  standardFontDataUrl: "/pdf-standard_fonts/",
  iccUrl: "/pdf-icc/",
};

const RANGE_CHUNK_BYTES = 65536;

type Props = {
  url: string;
  pageNumber: number;
  zoom: number;
  fitToWidth: boolean;
  onPageCount?: (count: number) => void;
  onError?: (message: string) => void;
  onPageImage?: (image: { pageNumber: number; dataUrl: string }) => void;
};

/**
 * Build a pdf.js range transport for URLs served by our own API. pdf.js asks
 * for byte ranges on demand, so large scanned PDFs open without downloading
 * the whole file first.
 */
async function createRangeTransport(url: string, signal: AbortSignal): Promise<pdfjsLib.PDFDataRangeTransport | null> {
  const first = await fetch(url, {
    headers: { Range: `bytes=0-${RANGE_CHUNK_BYTES - 1}` },
    signal,
    cache: "no-store",
  });
  if (first.status !== 206) {
    if (first.body) void first.body.cancel().catch(() => {});
    return null;
  }
  const contentRange = first.headers.get("content-range") ?? "";
  const total = Number(contentRange.split("/")[1]);
  const initialData = new Uint8Array(await first.arrayBuffer());
  if (!Number.isFinite(total) || total <= 0 || initialData.byteLength === 0) return null;

  const transport = new pdfjsLib.PDFDataRangeTransport(total, initialData);
  const pending = new Set<AbortController>();

  transport.requestDataRange = (begin: number, end: number) => {
    if (signal.aborted) return;
    const controller = new AbortController();
    pending.add(controller);
    fetch(url, {
      headers: { Range: `bytes=${begin}-${end - 1}` },
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (response.status !== 206 && response.status !== 200) {
          throw new Error(`Range request failed with HTTP ${response.status}`);
        }
        const buffer = new Uint8Array(await response.arrayBuffer());
        if (response.status === 200) {
          // The server ignored the Range header. Slice the returned bytes.
          const sliced = buffer.slice(begin, end);
          if (sliced.byteLength > 0) transport.onDataRange(begin, sliced);
        } else if (buffer.byteLength > 0) {
          transport.onDataRange(begin, buffer);
        }
      })
      .catch((error: unknown) => {
        const name = (error as { name?: string } | null)?.name;
        if (name === "AbortError") return;
        console.error("[pdf] range request failed", error);
      })
      .finally(() => pending.delete(controller));
  };

  const baseAbort = transport.abort.bind(transport);
  transport.abort = () => {
    for (const controller of pending) controller.abort();
    pending.clear();
    baseAbort();
  };

  return transport;
}

export function PdfCanvasViewer({ url, pageNumber, zoom, fitToWidth, onPageCount, onError, onPageImage }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [docReady, setDocReady] = useState(false);
  const docRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);
  const renderIdRef = useRef(0);
  const onPageCountRef = useRef(onPageCount);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onPageCountRef.current = onPageCount;
    onErrorRef.current = onError;
  }, [onPageCount, onError]);

  const renderPage = useCallback(
    async (targetPage: number) => {
      const pdf = docRef.current;
      const canvas = canvasRef.current;
      if (!pdf || !canvas) return;

      const renderId = ++renderIdRef.current;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      setError(null);

      try {
        const page = await pdf.getPage(targetPage);
        if (renderIdRef.current !== renderId || docRef.current !== pdf || canvasRef.current !== canvas) return;

        const dpr = Math.max(window.devicePixelRatio || 1, 2);
        let scale = zoom * dpr;
        if (fitToWidth && containerRef.current) {
          const baseViewport = page.getViewport({ scale: 1 });
          const width = containerRef.current.clientWidth || baseViewport.width;
          scale = (width / baseViewport.width) * dpr;
        }
        const viewport = page.getViewport({ scale });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

        const task = page.render({ canvas, viewport });
        renderTaskRef.current = task;
        await task.promise;
        if (renderTaskRef.current === task) renderTaskRef.current = null;
        if (renderIdRef.current !== renderId) return;
        const dataUrl = snapshotCanvas(canvas);
        if (dataUrl) onPageImage?.({ pageNumber: targetPage, dataUrl });
      } catch (err: unknown) {
        if (renderIdRef.current !== renderId || isCancellationError(err)) return;
        const msg = err instanceof Error ? err.message : "Could not render page.";
        setError(msg);
        onErrorRef.current?.(msg);
      }
    },
    [zoom, fitToWidth, onPageImage]
  );

  // Load the PDF document. Reload only when the URL changes.
  useEffect(() => {
    let cancelled = false;
    let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;
    let activeTransport: pdfjsLib.PDFDataRangeTransport | null = null;
    const abortController = new AbortController();

    async function loadPdf() {
      try {
        setError(null);
        setDocReady(false);

        // Use the worker saved on this device so saved books open offline.
        await ensurePdfWorker();
        if (cancelled) return;

        let sourceOptions: Parameters<typeof pdfjsLib.getDocument>[0] = { url, ...PDF_ASSET_OPTIONS };

        // Open coursebooks are proxied from archive.org. Use a range transport
        // when the server supports ranges so pages open quickly.
        if (url.includes("id=open_")) {
          try {
            const transport = await createRangeTransport(url, abortController.signal);
            if (cancelled) {
              transport?.abort();
              return;
            }
            if (transport) {
              activeTransport = transport;
              sourceOptions = { range: transport, ...PDF_ASSET_OPTIONS };
            }
          } catch (err: unknown) {
            if (cancelled || (err as { name?: string } | null)?.name === "AbortError") return;
            // Fall back to a normal URL fetch below.
          }
        }

        const task = pdfjsLib.getDocument(sourceOptions);
        loadingTask = task;
        const pdf = await task.promise;
        if (cancelled) {
          void task.destroy();
          return;
        }
        docRef.current = pdf;
        onPageCountRef.current?.(pdf.numPages);
        setDocReady(true);
      } catch (err: unknown) {
        if (cancelled || isCancellationError(err)) return;
        const msg = err instanceof Error ? err.message : "Could not load PDF.";
        setError(msg);
        onErrorRef.current?.(msg);
      }
    }

    void loadPdf();

    return () => {
      cancelled = true;
      abortController.abort();
      activeTransport?.abort();
      renderIdRef.current += 1;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      docRef.current = null;
      if (loadingTask) void loadingTask.destroy();
    };
  }, [url]);

  // Draw the current page once the document is ready, and on page/zoom changes.
  useEffect(() => {
    if (!docReady) return;
    void renderPage(pageNumber);
  }, [docReady, pageNumber, renderPage]);

  return (
    <div
      ref={containerRef}
      className="relative flex min-h-[420px] w-full items-center justify-center overflow-auto bg-[#525659] p-3 lg:min-h-[68vh]"
    >
      <canvas ref={canvasRef} className={`shadow-hard ${error ? "hidden" : ""}`} />
      {error && (
        <div className="flex min-h-[420px] w-full items-center justify-center bg-[#525659] p-6 text-center text-sm text-white">
          <div className="max-w-md rounded-xl border-2 border-white/10 bg-[#DC2626] p-4 text-white">
            <p className="font-bold">This PDF could not be opened.</p>
            <p className="mt-1 text-xs">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/** Small JPEG of the rendered page for the study coach OCR request. */
function snapshotCanvas(canvas: HTMLCanvasElement): string | null {
  if (!canvas.width || !canvas.height) return null;
  try {
    const scale = Math.min(1, 1600 / Math.max(canvas.width, canvas.height));
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(canvas.width * scale));
    out.height = Math.max(1, Math.round(canvas.height * scale));
    const ctx = out.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    return out.toDataURL("image/jpeg", 0.82);
  } catch {
    return null;
  }
}

function isCancellationError(err: unknown): boolean {
  if (!err) return false;
  const errObj = err as { name?: string; message?: string };
  const name = (errObj.name || "").toLowerCase();
  const message = (errObj.message || "").toLowerCase();
  return name.includes("cancel") || name.includes("abort") || message.includes("cancel") || message.includes("abort");
}
