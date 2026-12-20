import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getSource } from "@/lib/library";
import { cleanPageText, getPageText, hasUsablePageText, withTimeout } from "@/lib/materials";
import { visionOcrPage } from "@/lib/nvidia";
import { createStudyGuide } from "@/lib/study-guide";
import { OPEN_COURSEBOOKS } from "@/src/config/openCoursebooks";
import type { LibrarySource } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

const OCR_TIMEOUT_MS = 90_000;
const MAX_PAGE_IMAGE_CHARS = 3_000_000;

/** Open coursebooks (ids like open_oer-11) are not in data/library.json. */
function resolveOpenSource(sourceId: string): LibrarySource | null {
  if (!sourceId.startsWith("open_")) return null;
  const book = OPEN_COURSEBOOKS.find((item) => `open_${item.id}` === sourceId);
  if (!book) return null;
  return {
    id: sourceId,
    title: book.title,
    level: book.cefrLevel,
    kind: "coursebook",
    status: "ready",
    pageCount: 0,
    topicCount: 0,
    topics: [],
    targetLanguage: book.language,
  };
}

function sanitizePageImage(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length > MAX_PAGE_IMAGE_CHARS) return null;
  if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return null;
  return trimmed;
}

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) {
      return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    }
    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
    const data = body.data as {
      sourceId?: string;
      page?: number;
      mode?: string;
      targetLanguage?: string;
      outputLanguage?: string;
      pageImage?: string;
    };

    const sourceId = (data.sourceId ?? "").toString().trim();
    if (!sourceId) return apiError(400, "missing_source", "Provide a sourceId.");
    const isOpenBook = sourceId.startsWith("open_");
    const source = getSource(sourceId) ?? resolveOpenSource(sourceId);
    if (!source) return apiError(404, "source_not_found", "That book is not in your library.");

    const totalPages = Math.max(1, source.pageCount || 1);
    const requestedPage = Number(data.page ?? 1);
    const safePage = Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 1;
    // Open coursebook PDFs are not stored on the server, so their page count is
    // unknown here. Accept the requested page and let the browser image OCR read it.
    const page = isOpenBook ? Math.max(1, safePage) : Math.min(Math.max(1, safePage), totalPages);
    const mode = data.mode === "grammar" || data.mode === "quiz" ? data.mode : "guide";

    const pageImage = sanitizePageImage(data.pageImage);
    const pageResult = isOpenBook ? null : await getPageText(sourceId, page, { allowOcr: !pageImage });
    if (!isOpenBook && !pageResult) return apiError(404, "page_not_found", "That page could not be read.");

    let pageText = pageResult?.text ?? "";
    let textSource: "native" | "ocr" | "none" = pageResult?.textSource ?? "none";
    let needsOcr = pageResult?.needsOcr ?? true;
    let warning = pageResult?.warning ?? (pageImage ? undefined : "This page is a scanned image and needs the rendered page to read it.");
    let ocrUnavailable = pageResult?.ocrUnavailable ?? false;

    // When the server has no readable text layer for this page (a scanned book,
    // or the PDF is not stored on the server), OCR the page image from the browser.
    if (pageImage && !hasUsablePageText(pageText)) {
      try {
        const level = source.level && source.level !== "ALL" ? source.level : "B1";
        const ocr = await withTimeout(visionOcrPage(pageImage, level), OCR_TIMEOUT_MS, "AI OCR took too long on this page.");
        const ocrText = cleanPageText(ocr.text || ocr.topics.map((topic) => topic.text).join("\n\n"));
        if (ocrText.trim()) {
          pageText = ocrText;
          textSource = "ocr";
          needsOcr = false;
          warning = undefined;
          ocrUnavailable = false;
        } else {
          warning = "AI OCR did not find readable text on this page. You can retry this page.";
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "AI OCR could not read this page.";
        warning = `${message} You can retry this page.`;
      }
    }

    const guide = await createStudyGuide({
      source,
      page,
      mode,
      pageText,
      textSource,
      needsOcr,
      warning,
      ocrUnavailable,
      targetLanguage: data.targetLanguage,
      outputLanguage: data.outputLanguage === "en" ? "en" : "target",
    });
    return NextResponse.json(guide);
  } catch (error) {
    console.warn(`[study-guide] failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return apiError(502, "guide_failed", "The AI study coach could not analyse this page. Try again.", true);
  }
}
