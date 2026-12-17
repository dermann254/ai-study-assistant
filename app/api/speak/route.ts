import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { makeSpeechResponse } from "@/lib/speech";
import type { SpeakResponse } from "@/lib/types";
import { SpeakRequestSchema, firstIssue } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  if (!isAiConfigured()) {
    return apiError(503, "ai_not_configured", "Add NVIDIA_API_KEY to .env.local, then restart the app.");
  }

  const body = await readJson(request);
  if (!body.ok) {
    return apiError(400, "invalid_json", "The request was not valid JSON.");
  }
  const parsed = SpeakRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError(400, "invalid_request", firstIssue(parsed.error));
  }

  const language = { ...parsed.data.language, locale: parsed.data.language.locale ?? null };
  let speech: SpeakResponse;
  try {
    speech = await makeSpeechResponse(parsed.data.text, language, parsed.data.gender);
  } catch (error) {
    console.error("[speak] speech failed:", error);
    return apiError(500, "speech_failed", "Could not create speech audio. Try again.", true);
  }
  return NextResponse.json(speech);
}
