import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { makeSpeechResponse } from "@/lib/speech";
import type { SpeakResponse } from "@/lib/types";
import { SpeakRequestSchema, firstIssue } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 45;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded && forwarded !== "") {
    return forwarded.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp !== "") {
    return realIp;
  }
  return "unknown";
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  // Rate limit: 30 speech requests per minute per IP
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`speak:${ip}`, 30, 60 * 1000);
  if (!rl.allowed) {
    return apiError(429, "rate_limited", "Too many requests. Try again later.", true);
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
