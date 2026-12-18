"use client";

import { useEffect, useRef, useState } from "react";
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
};

export function PdfCanvasViewer({ url, pageNumber, zoom, fitToWidth, onPageCount, onError }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const docRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderCancellationRef = useRef<{ cancel: () => void } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentProxy | null = null;

    async function loadPdf() {
      try {
        setLoading(true);
        setError(null);
        const task = pdfjsLib.getDocument({ url });
        loadingTask = task;
        const pdf = await task.promise;
        if (cancelled) {
          task.destroy();
          return;
        }
        docRef.current = pdf;
        if (onPageCount) onPageCount(pdf.numPages);
        setLoading(false);
        await renderPage(pdf, pageNumber);
      } catch (err: unknown) {
        if (cancelled) return;
        if (!isCancellationError(err)) {
          const msg = err instanceof Error ? err.message : "Could not load PDF.";
          setError(msg);
          onError?.(msg);
        }
        setLoading(false);
      }
    }

    void loadPdf();

    return () => {
      cancelled = true;
      if (loadingTask) loadingTask.destroy();
    };
  }, [url]);

  useEffect(() => {
    if (!docRef.current) return;
    let cancelled = false;

    async function renderPage() {
      try {
        const page = await docRef.current!.getPage(pageNumber);
        const dpr = window.devicePixelRatio || 1;
        let scale = zoom;
        if (fitToWidth && containerRef.current) {
          const baseViewport = page.getViewport({ scale: 1 });
          const width = containerRef.current.clientWidth || baseViewport.width;
          scale = (width / baseViewport.width) * dpr;
        }
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current!;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
        const renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
        setLoading(false);
      } catch (err: unknown) {
        if (cancelled || isCancellationError(err)) return;
        const msg = err instanceof Error ? err.message : "Could not render page.";
        setError(msg);
        onError?.(msg);
        setLoading(false);
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
    };
  }, [pageNumber, zoom, fitToWidth, docRef.current]);

  return (
    <div ref={containerRef} className="relative flex min-h-[420px] w-full items-center justify-center overflow-auto bg-[#525659] p-3 lg:min-h-[68vh]">
      {error && (
        <div className="flex min-h-[420px] w-full items-center justify-center bg-[#525659] p-6 text-center text-sm text-surface">
          <div className="max-w-md rounded-xl border-2 border-ink bg-coral p-4 text-ink">
            <p className="font-bold">This PDF could not be opened.</p>
            <p className="mt-1 text-xs">{error}</p>
          </div>
        </div>
      )}
      {!error && (
        <canvas ref={canvasRef} className="shadow-hard" />
      )}
    </div>
  );
}

function isCancellationError(err: unknown): boolean {
  if (!err) return false;
  const errObj = err as { name?: string; message?: string };
  const name = (errObj.name || "").toLowerCase();
  const message = (errObj.message || "").toLowerCase();
  return name.includes("cancel") || name.includes("abort") || message.includes("cancel") || message.includes("abort");
}