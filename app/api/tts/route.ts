import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { makeSpeechResponse } from "@/lib/speech";
import type { LanguageRef } from "@/lib/types";
import { TtsRequestSchema, firstIssue } from "@/lib/validation";
import { getBrowserLocale, getVoiceEntryOrOther, type VoiceGender } from "@/src/config/voices";

export const runtime = "nodejs";
export const maxDuration = 45;

const LOCALE_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

interface TtsSuccessResponse {
  fallback: false;
  audio: string;
  tts: "magpie";
  ttsVoice: string | null;
  locale: string;
  text: string;
  gender: VoiceGender;
}

interface TtsFallbackResponse {
  fallback: true;
  locale: string;
  text: string;
  gender: VoiceGender;
}

type TtsLanguageInput = string | { code: string; name?: string; locale?: string | null };

function toLanguageRef(input: TtsLanguageInput): LanguageRef {
  if (typeof input === "string") {
    const code = input.toLowerCase();
    const entry = getVoiceEntryOrOther(code);
    return { code, name: entry.name, locale: entry.locale };
  }
  const code = input.code.toLowerCase();
  return { code, name: input.name ?? getVoiceEntryOrOther(code).name, locale: input.locale ?? null };
}

/** Locale for browser speechSynthesis fallback. Custom "other" keeps its valid locale. */
function fallbackLocaleFor(language: LanguageRef): string {
  const entry = getVoiceEntryOrOther(language.code);
  if (language.code === "other" || language.code === "auto") {
    return language.locale && LOCALE_PATTERN.test(language.locale) ? language.locale : "en-US";
  }
  return entry.browserLocale || entry.locale || getBrowserLocale(language.code);
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  const body = await readJson(request);
  if (!body.ok) {
    return apiError(400, "invalid_json", "The request was not valid JSON.");
  }
  const parsed = TtsRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError(400, "invalid_request", firstIssue(parsed.error));
  }

  const text = parsed.data.text.trim();
  const gender: VoiceGender = parsed.data.gender ?? "female";
  const language = toLanguageRef(parsed.data.language);
  const entry = getVoiceEntryOrOther(language.code);
  const locale = fallbackLocaleFor(language);

  const fallback = (): TtsFallbackResponse => ({
    fallback: true,
    locale,
    text,
    gender,
  });

  if (!entry.magpieSupported) {
    return NextResponse.json(fallback());
  }

  if (!isAiConfigured()) {
    console.error(`[tts] NVIDIA_API_KEY is missing; falling back to browser speech for ${language.code}/${gender}.`);
    return NextResponse.json(fallback());
  }

  try {
    const speech = await makeSpeechResponse(text, { ...language, locale }, gender);
    if (speech.tts === "magpie" && speech.audio) {
      const response: TtsSuccessResponse = {
        fallback: false,
        audio: speech.audio,
        tts: "magpie",
        ttsVoice: speech.ttsVoice,
        locale,
        text,
        gender,
      };
      return NextResponse.json(response);
    }
    console.error(
      `[tts] Magpie returned no audio for ${language.code}/${gender} (${entry.magpieLocale}); falling back to browser speech.`,
    );
  } catch (error) {
    console.error(
      `[tts] Magpie synthesis failed for ${language.code}/${gender} (${entry.magpieLocale}): ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    );
  }

  return NextResponse.json(fallback());
}
