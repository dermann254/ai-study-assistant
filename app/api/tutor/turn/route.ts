import { NextResponse } from "next/server";
import { ProviderError, isAiConfigured } from "@/lib/ai";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { makeSpeechResponse } from "@/lib/speech";
import { runTutorTurn } from "@/lib/tutor";
import { hasGermanLeak } from "@/lib/german-leak-guard";
import type { TurnResponse } from "@/lib/types";
import { TurnRequestSchema, firstIssue } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 60;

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
  const parsed = TurnRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError(400, "invalid_request", firstIssue(parsed.error));
  }

  const inputContext = parsed.data.context;
  const context = {
    ...inputContext,
    language: { ...inputContext.language, locale: inputContext.language.locale ?? null },
  };
  const text = parsed.data.text?.trim() ?? "";
  if (!context.opening && !text) {
    return apiError(422, "empty_input", "I did not catch words. Type it or try again.");
  }

  const brainStart = Date.now();
  let turn;
  try {
    turn = await runTutorTurn(context, context.opening ? undefined : text);
    // Anti-leak guard: non-German responses must not contain German words
    if (context.language.code !== "de" && hasGermanLeak(turn as unknown as Record<string, unknown>)) {
      turn = await runTutorTurn(context, context.opening ? undefined : text + "\n\nCRITICAL: Reply only in the target language. No German words.");
    }
  } catch (error) {
    if (error instanceof ProviderError) {
      if (error.status === 401 || error.status === 403) {
        return apiError(502, "ai_auth_failed", "NVIDIA did not accept the API key. Check NVIDIA_API_KEY in .env.local.", false);
      }
      if (error.status === 429 || /busy/i.test(error.message)) {
        return apiError(502, "tutor_busy", "The NVIDIA tutor service is busy right now. Press Retry in a moment.", true);
      }
      if (error.status === 504) {
        return apiError(504, "tutor_timeout", "The tutor took too long to answer. Press Retry.", true);
      }
      return apiError(502, "tutor_failed", "The tutor did not answer properly. Press Retry.", error.retryable);
    }
    console.error(`[tutor] unexpected error: ${error instanceof Error ? error.name : "unknown"}`);
    return apiError(500, "tutor_failed", "Something went wrong on the tutor's side. Press Retry.", true);
  }

  const speakStart = Date.now();
  let speech: Awaited<ReturnType<typeof makeSpeechResponse>>;
  try {
    speech = await makeSpeechResponse(turn.reply, context.language, parsed.data.gender);
  } catch (error) {
    console.error("[tutor] speech step failed:", error);
    speech = { audio: null, tts: "browser", ttsVoice: null, ttsFallback: "magpie_unavailable" };
  }
  const response: TurnResponse = {
    transcript: context.opening ? null : text,
    ...turn,
    ...speech,
    timings: { brainMs: speakStart - brainStart, speakMs: Date.now() - speakStart },
  };

  return NextResponse.json(response);
}
