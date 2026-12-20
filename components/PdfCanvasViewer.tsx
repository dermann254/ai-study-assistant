"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";

// Configure worker URL for Next.js
pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

type Props = {
  url: string;
  pageNumber: number;
  zoom: number;
  fitToWidth: boolean;
  onPageCount?: (count: number) => void;
  onError?: (message: string) => void;
  onPageImage?: (image: { pageNumber: number; dataUrl: string } | null) => void;
};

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
  const onPageImageRef = useRef(onPageImage);

  useEffect(() => {
    onPageCountRef.current = onPageCount;
    onErrorRef.current = onError;
    onPageImageRef.current = onPageImage;
  }, [onPageCount, onError, onPageImage]);

  const renderPage = useCallback(
    async (targetPage: number) => {
      const pdf = docRef.current;
      const canvas = canvasRef.current;
      if (!pdf || !canvas) return;

      const renderId = ++renderIdRef.current;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      setError(null);
      onPageImageRef.current?.(null);

      try {
        const page = await pdf.getPage(targetPage);
        if (renderIdRef.current !== renderId || docRef.current !== pdf || canvasRef.current !== canvas) return;

        const dpr = window.devicePixelRatio || 1;
        let scale = zoom;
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
        if (dataUrl) onPageImageRef.current?.({ pageNumber: targetPage, dataUrl });
      } catch (err: unknown) {
        if (renderIdRef.current !== renderId || isCancellationError(err)) return;
        const msg = err instanceof Error ? err.message : "Could not render page.";
        setError(msg);
        onErrorRef.current?.(msg);
      }
    },
    [zoom, fitToWidth]
  );

  // Load the PDF document. Reload only when the URL changes.
  useEffect(() => {
    let cancelled = false;
    let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;

    async function loadPdf() {
      try {
        setError(null);
        setDocReady(false);
        const task = pdfjsLib.getDocument({
          url,
          wasmUrl: "/pdf-wasm/",
          cMapUrl: "/pdf-cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdf-standard_fonts/",
          iccUrl: "/pdf-icc/",
        });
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
        <div className="flex min-h-[420px] w-full items-center justify-center bg-[#525659] p-6 text-center text-sm text-surface">
          <div className="max-w-md rounded-xl border-2 border-ink bg-coral p-4 text-ink">
            <p className="font-bold">This PDF could not be opened.</p>
            <p className="mt-1 text-xs">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function snapshotCanvas(canvas: HTMLCanvasElement): string | null {
  if (!canvas.width || !canvas.height) return null;
  try {
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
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
