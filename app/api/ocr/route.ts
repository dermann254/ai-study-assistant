import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getSource, listSources } from "@/lib/library";
import { getPageText } from "@/lib/materials";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Read one PDF page. Native text extraction runs first. Only when a page has
 * no embedded text layer do we render that single page and run Vision OCR.
 * Large PDFs are never uploaded or rendered as a batch from the browser.
 */
export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) {
      return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    }
    const body = await readJson(request);
    if (!body.ok || !body.data || typeof body.data !== "object" || Array.isArray(body.data)) return apiError(400, "invalid_json", "Provide a JSON object.");
    const data = body.data as {
      sourceId?: string;
      fileName?: string;
      title?: string;
      page?: number;
      startPage?: number;
      batchSize?: number;
    };

    let source = data.sourceId ? getSource(data.sourceId.toString()) : null;
    if (!source) {
      const lookup = (data.title ?? data.fileName ?? "").toString().trim().toLowerCase();
      if (lookup) {
        source =
          listSources().find(
            (item) => item.title.toLowerCase() === lookup || (item.file ?? "").toLowerCase() === lookup,
          ) ?? null;
      }
    }
    if (!source) {
      return apiError(404, "source_not_found", "No matching study source was found.");
    }

    const totalPages = Math.max(1, source.pageCount || 1);
    const rawPage = Number(data.page ?? data.startPage ?? 1);
    const page = Math.min(Math.max(1, Number.isFinite(rawPage) ? Math.trunc(rawPage) : 1), totalPages);

    const pageResult = await getPageText(source.id, page, { allowOcr: true });
    if (!pageResult) {
      return apiError(404, "page_not_found", "That page could not be read.");
    }

    const text = pageResult.text.trim();
    const topics = text
      ? [
          {
            id: `ocr-${source.id}-p${page}`,
            title: `${source.title} · Page ${page}`,
            preview: text.slice(0, 160),
            text: text.slice(0, 6000),
            pageStart: page,
            pageEnd: page,
          },
        ]
      : [];

    return NextResponse.json({
      ok: true,
      sourceId: source.id,
      title: source.title,
      status: page < totalPages ? "processing" : "ready",
      totalPages,
      startPage: page,
      endPage: page,
      hasMore: page < totalPages,
      pageText: text,
      textSource: pageResult.textSource,
      needsOcr: pageResult.needsOcr,
      topics,
      warning: pageResult.warning,
      errors: pageResult.warning ? [pageResult.warning] : undefined,
    });
  } catch (error) {
    console.warn(`[ocr] failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return apiError(502, "ocr_failed", "This page could not be read right now. Try again.", true);
  }
}
