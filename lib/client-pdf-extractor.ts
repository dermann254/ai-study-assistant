"use client";

import * as pdfjsLib from "pdfjs-dist";

// Set worker source for client-side PDF processing
if (typeof window !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdfjs.worker.mjs";
}

// Helper: detect if text looks like a chapter/unit heading
function isHeading(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length === 0 || trimmed.length >= 80) return false;
  if (/^(chapter|unit|module|section)\s+\d+/i.test(trimmed)) return true;
  return /^[A-Z0-9\s\-/.]+$/.test(trimmed);
}

// Extract text from all pages using pdfjs-dist
export async function extractPdfTextClientSide(
  file: File,
  onProgress?: (page: number, total: number, text: string) => void,
): Promise<{
  extractedPages: Record<number, string>;
  chapters: { pageNum: number; title: string }[];
}> {
  const loadingTask = pdfjsLib.getDocument({ data: await file.arrayBuffer() });
  const pdf = await loadingTask.promise;

  const extractedPages: Record<number, string> = {};
  const chapters: { pageNum: number; title: string }[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = (content.items as any[]).map((item) => item.str).join(" ");
    extractedPages[i] = pageText;

    if (isHeading(pageText)) {
      const firstLine = pageText.split("\n")[0].trim();
      if (firstLine) chapters.push({ pageNum: i, title: firstLine });
    }

    onProgress?.(i, pdf.numPages, pageText);
  }

  return { extractedPages, chapters };
}

// Render a single page to compressed JPEG canvas for vision API input
export async function renderPageToCanvas(
  pdf: any,
  pageNum: number,
  maxWidth: number = 1200,
  quality: number = 0.75,
): Promise<{ canvas: HTMLCanvasElement; blob: Blob }> {
  const page = await pdf.getPage(pageNum);
  const viewport = page.getViewport({ scale: 1.5 });

  let scale = maxWidth / viewport.width;
  if (viewport.height * scale > 1600) {
    scale = 1600 / viewport.height;
  }

  const scaledViewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  canvas.width = scaledViewport.width;
  canvas.height = scaledViewport.height;
  const ctx = canvas.getContext("2d");

  if (!ctx) throw new Error("No canvas context");

  const renderContext = {
    canvasContext: ctx,
    viewport: scaledViewport,
  };
  await page.render(renderContext).promise;

  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else resolve(new Blob());
      },
      "image/jpeg",
      quality,
    );
  });

  return { canvas, blob };
}

// Export just the text snippets for AI (no PDF binary)
export function getTextSnippets(
  extractedPages: Record<number, string>,
  maxChars: number = 3000,
): string[] {
  const snippets: string[] = [];
  let remaining = maxChars;
  const pages = Object.keys(extractedPages).sort((a, b) => Number(a) - Number(b));

  for (const pageNum of pages) {
    if (remaining <= 0) break;
    const text = extractedPages[Number(pageNum)].trim();
    if (!text) continue;
    const chunk = text.slice(0, remaining);
    if (chunk) {
      snippets.push(chunk);
      remaining -= chunk.length;
    }
  }

  return snippets;
}