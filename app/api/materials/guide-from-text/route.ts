import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { createStudyGuide } from "@/lib/study-guide";
import type { LibrarySource } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

function modeValue(value: unknown): "guide" | "grammar" | "quiz" {
  if (value === "grammar") return "grammar";
  if (value === "quiz") return "quiz";
  return "guide";
}

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) {
      return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    }
    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");

    const data = body.data as {
      pageText?: string;
      page?: number;
      mode?: string;
      targetLanguage?: string;
      outputLanguage?: string;
      nativeLanguage?: string;
    };

    const pageText = (data.pageText ?? "").trim();
    if (!pageText) return apiError(400, "missing_text", "Provide extracted page text.");

    const page = Number(data.page ?? 1);
    const mode = modeValue(data.mode);
    const targetLanguage = data.targetLanguage || "German";
    const outputLanguage = data.outputLanguage === "en" ? "en" : "target";
    const nativeLanguage = data.nativeLanguage;

    const source: LibrarySource = {
      id: "local-pdf",
      title: "Local PDF",
      level: "A1",
      kind: "coursebook",
      status: "ready",
      pageCount: 1,
      topicCount: 0,
      topics: [],
      targetLanguage,
    };

    const guide = await createStudyGuide({
      source,
      page,
      mode,
      pageText,
      textSource: "native",
      needsOcr: false,
      targetLanguage,
      outputLanguage,
      nativeLanguage,
    });

    return NextResponse.json(guide);
  } catch (error) {
    console.warn(`[guide-from-text] failed: ${error instanceof Error ? error.message : "unknown error"}`);
    return apiError(502, "guide_failed", "The AI study coach could not analyse this page. Try again.", true);
  }
}