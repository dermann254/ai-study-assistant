import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getSource } from "@/lib/library";
import { getPageText } from "@/lib/materials";
import { createStudyGuide } from "@/lib/study-guide";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) {
      return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    }
    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
    const data = body.data as { sourceId?: string; page?: number; mode?: string; targetLanguage?: string; outputLanguage?: string };

    const sourceId = (data.sourceId ?? "").toString().trim();
    if (!sourceId) return apiError(400, "missing_source", "Provide a sourceId.");
    const source = getSource(sourceId);
    if (!source) return apiError(404, "source_not_found", "That book is not in your library.");

    const totalPages = Math.max(1, source.pageCount || 1);
    const requestedPage = Number(data.page ?? 1);
    const page = Math.min(Math.max(1, Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 1), totalPages);
    const mode = data.mode === "grammar" || data.mode === "quiz" ? data.mode : "guide";

    const pageResult = await getPageText(sourceId, page, { allowOcr: true });
    if (!pageResult) return apiError(404, "page_not_found", "That page could not be read.");

    const guide = await createStudyGuide({
      source,
      page,
      mode,
      pageText: pageResult.text,
      textSource: pageResult.textSource,
      needsOcr: pageResult.needsOcr,
      warning: pageResult.warning,
      ocrUnavailable: pageResult.ocrUnavailable,
      targetLanguage: data.targetLanguage,
      outputLanguage: data.outputLanguage === "en" ? "en" : "target",
    });
    return NextResponse.json(guide);
  } catch (error) {
    console.warn(`[study-guide] failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return apiError(502, "guide_failed", "The AI study coach could not analyse this page. Try again.", true);
  }
}
